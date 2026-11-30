-- Roles and permissions for the CMS.
-- Run in the Supabase SQL editor after 0001_init.sql and 0002_mail.sql. Safe to run again.
--
-- A role is a named list of permissions such as 'pages.edit'. The administrator role holds '*'.
-- Row-level security below checks these permissions, so the database enforces them even if the
-- CMS or its API had a bug. Permission names are listed in src/lib/permissions.ts.

-- ---------- Roles ----------
create table if not exists public.roles (
  key text primary key check (key ~ '^[a-z0-9-]+$'),
  name text not null,
  description text not null default '',
  permissions text[] not null default '{}',
  is_system boolean not null default false,
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists touch_updated_at on public.roles;
create trigger touch_updated_at before update on public.roles for each row execute function public.touch_updated_at();

insert into public.roles (key, name, description, permissions, is_system, sort) values
  ('admin', 'Administrator', 'Everything, including users, roles and email settings.', '{*}', true, 1),
  ('editor', 'Editor', 'Writes and publishes all content, manages menus, media and leads.',
    '{pages.view,pages.edit,pages.publish,pages.delete,menus.view,menus.edit,scrapers.view,scrapers.edit,scrapers.publish,scrapers.delete,guides.view,guides.edit,guides.publish,guides.delete,media.view,media.upload,media.delete,leads.view,leads.edit,settings.view}', false, 2),
  ('author', 'Author', 'Writes drafts of pages and guides. Someone who can publish puts them live.',
    '{pages.view,pages.edit,scrapers.view,guides.view,guides.edit,media.view,media.upload}', false, 3),
  ('sales', 'Sales', 'Works the leads from the free-pilot form.', '{leads.view,leads.edit}', false, 4),
  ('none', 'No access', 'Can sign in but sees nothing. New sign-ups start here.', '{}', true, 99)
on conflict (key) do nothing;
-- The administrator role always has everything.
update public.roles set permissions = '{*}', is_system = true where key = 'admin';

-- ---------- Profiles: role becomes a reference to roles; accounts can be disabled ----------
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add column if not exists active boolean not null default true;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_role_fkey') then
    alter table public.profiles add constraint profiles_role_fkey foreign key (role) references public.roles (key) on update cascade on delete restrict;
  end if;
end $$;

-- ---------- Permission checks ----------
create or replace function public.my_permissions()
returns text[]
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((
    select r.permissions from public.profiles p join public.roles r on r.key = p.role
    where p.id = auth.uid() and p.active
  ), '{}');
$$;

create or replace function public.has_permission(perm text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p join public.roles r on r.key = p.role
    where p.id = auth.uid() and p.active and ('*' = any (r.permissions) or perm = any (r.permissions))
  );
$$;

-- Existing helpers keep working: "editor" now means "can use the CMS at all".
create or replace function public.is_editor()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(array_length(public.my_permissions(), 1), 0) > 0;
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select '*' = any (public.my_permissions());
$$;

grant execute on function public.my_permissions(), public.has_permission(text), public.is_editor(), public.is_admin() to anon, authenticated, service_role;

-- Role and active flag can only be changed by someone who manages users (or by the server with the secret key).
create or replace function public.protect_profile_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not public.has_permission('users.manage') then
    new.role := old.role;
    new.active := old.active;
  end if;
  if new.email is distinct from old.email and auth.uid() is not null then
    new.email := old.email; -- email follows auth.users, not this table
  end if;
  return new;
end;
$$;

-- ---------- Row-level security, by permission ----------
alter table public.roles enable row level security;
drop policy if exists "roles: cms users read" on public.roles;
create policy "roles: cms users read" on public.roles for select to authenticated using (true);
drop policy if exists "roles: manage" on public.roles;
create policy "roles: manage" on public.roles for all to authenticated using (public.has_permission('roles.manage')) with check (public.has_permission('roles.manage'));
grant select, insert, update, delete on public.roles to authenticated;
grant all on public.roles to service_role;

-- profiles
drop policy if exists "profiles: read own or as editor" on public.profiles;
drop policy if exists "profiles: read own or as user manager" on public.profiles;
create policy "profiles: read own or as user manager" on public.profiles
  for select to authenticated using (id = auth.uid() or public.has_permission('users.view'));
drop policy if exists "profiles: update own" on public.profiles;
create policy "profiles: update own" on public.profiles
  for update to authenticated using (id = auth.uid() or public.has_permission('users.manage')) with check (id = auth.uid() or public.has_permission('users.manage'));

-- settings and menus
drop policy if exists "settings: editor write" on public.settings;
create policy "settings: editor write" on public.settings for all to authenticated
  using (public.has_permission('settings.edit')) with check (public.has_permission('settings.edit'));
drop policy if exists "menus: editor write" on public.menus;
create policy "menus: editor write" on public.menus for all to authenticated
  using (public.has_permission('menus.edit')) with check (public.has_permission('menus.edit'));

-- pages, scrapers, guides: drafts need <t>.edit; anything published (before or after the change) also needs <t>.publish
do $$
declare t text;
begin
  foreach t in array array['pages', 'scrapers', 'guides'] loop
    execute format('drop policy if exists "%s: public read published" on public.%I', t, t);
    execute format('create policy "%s: public read published" on public.%I for select to anon, authenticated using (status = ''published'' or public.has_permission(''%s.view''))', t, t, t);
    execute format('drop policy if exists "%s: editor write" on public.%I', t, t);
    execute format('drop policy if exists "%s: insert" on public.%I', t, t);
    execute format('drop policy if exists "%s: update" on public.%I', t, t);
    execute format('drop policy if exists "%s: delete" on public.%I', t, t);
    execute format('create policy "%s: insert" on public.%I for insert to authenticated with check (public.has_permission(''%s.edit'') and (status <> ''published'' or public.has_permission(''%s.publish'')))', t, t, t, t);
    execute format('create policy "%s: update" on public.%I for update to authenticated using (public.has_permission(''%s.edit'') and (status <> ''published'' or public.has_permission(''%s.publish''))) with check (public.has_permission(''%s.edit'') and (status <> ''published'' or public.has_permission(''%s.publish'')))', t, t, t, t, t, t);
    execute format('create policy "%s: delete" on public.%I for delete to authenticated using (public.has_permission(''%s.delete'') and (status <> ''published'' or public.has_permission(''%s.publish'')))', t, t, t, t);
  end loop;
end $$;

-- leads
drop policy if exists "leads: editor read" on public.leads;
create policy "leads: editor read" on public.leads for select to authenticated using (public.has_permission('leads.view'));
drop policy if exists "leads: editor update" on public.leads;
create policy "leads: editor update" on public.leads for update to authenticated using (public.has_permission('leads.edit')) with check (public.has_permission('leads.edit'));
drop policy if exists "leads: editor delete" on public.leads;
create policy "leads: editor delete" on public.leads for delete to authenticated using (public.has_permission('leads.delete'));

-- email settings
drop policy if exists "mail_settings: admin only" on public.mail_settings;
create policy "mail_settings: admin only" on public.mail_settings for all to authenticated
  using (public.has_permission('mail.manage')) with check (public.has_permission('mail.manage'));

-- media (storage)
drop policy if exists "media: editors list" on storage.objects;
create policy "media: editors list" on storage.objects for select to authenticated using (bucket_id = 'media' and public.has_permission('media.view'));
drop policy if exists "media: editors upload" on storage.objects;
create policy "media: editors upload" on storage.objects for insert to authenticated with check (bucket_id = 'media' and public.has_permission('media.upload'));
drop policy if exists "media: editors update" on storage.objects;
create policy "media: editors update" on storage.objects for update to authenticated using (bucket_id = 'media' and public.has_permission('media.upload'));
drop policy if exists "media: editors delete" on storage.objects;
create policy "media: editors delete" on storage.objects for delete to authenticated using (bucket_id = 'media' and public.has_permission('media.delete'));
