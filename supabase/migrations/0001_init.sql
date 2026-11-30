-- Scraplex CMS schema.
-- Run once in the Supabase SQL editor (or `supabase db push`), then `npm run seed`.
-- Reading: anyone can read published content. Writing: signed-in users whose profile role is admin or editor.

create extension if not exists pgcrypto;

-- ---------- Profiles (one per auth user) ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null default '',
  full_name text not null default '',
  avatar_url text not null default '',
  -- New sign-ups get no CMS access until an admin sets their role.
  role text not null default 'none' check (role in ('admin', 'editor', 'none')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- True for signed-in CMS users. Roles beyond admin/editor can be added here later.
create or replace function public.is_editor()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role in ('admin', 'editor'));
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- New auth users get a profile automatically.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, coalesce(new.email, ''), coalesce(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keep profiles.email in step when a user changes their sign-in email.
create or replace function public.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.profiles set email = coalesce(new.email, '') where id = new.id;
  return new;
end;
$$;

drop trigger if exists on_auth_user_email_changed on auth.users;
create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row execute function public.handle_user_email_change();

-- Only admins may change a role (users can edit their own name and avatar).
create or replace function public.protect_profile_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role and auth.uid() is not null and not public.is_admin() then
    new.role := old.role;
  end if;
  if new.email is distinct from old.email and auth.uid() is not null then
    new.email := old.email; -- email follows auth.users, not this table
  end if;
  return new;
end;
$$;

drop trigger if exists protect_profile_role on public.profiles;
create trigger protect_profile_role
  before update on public.profiles
  for each row execute function public.protect_profile_role();

-- ---------- updated_at helper ----------
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------- Site settings (a single row) ----------
create table if not exists public.settings (
  id int primary key default 1 check (id = 1),
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- ---------- Menus ----------
create table if not exists public.menus (
  key text primary key check (key ~ '^[a-z0-9-]+$'),
  name text not null default '',
  items jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- ---------- Pages (built from sections) ----------
create table if not exists public.pages (
  id uuid primary key default gen_random_uuid(),
  path text not null unique check (path ~ '^/([a-z0-9-]+(/[a-z0-9-]+)*)?$'),
  title text not null default '',
  status text not null default 'draft' check (status in ('published', 'draft')),
  seo_title text not null default '',
  seo_description text not null default '',
  og_image text not null default '',
  noindex boolean not null default false,
  tip jsonb,
  sections jsonb not null default '[]'::jsonb,
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- Scrapers ----------
create table if not exists public.scrapers (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  status text not null default 'draft' check (status in ('published', 'draft')),
  sort int not null default 0,
  no text not null default '',
  cat text not null default '',
  cat_name text not null default '',
  name text not null default '',
  short_name text not null default '',
  calc_label text not null default '',
  compare_label text not null default '',
  short text not null default '',
  price numeric(10, 2) not null default 0,
  unit text not null default 'results',
  icon_url text not null default '',
  apify_url text not null default '',
  intro text not null default '',
  facts jsonb not null default '[]'::jsonb,
  field_groups jsonb not null default '[]'::jsonb,
  inputs jsonb not null default '[]'::jsonb,
  uses jsonb not null default '[]'::jsonb,
  card_fields jsonb not null default '[]'::jsonb,
  card_uses jsonb not null default '[]'::jsonb,
  run_input text not null default '',
  faq jsonb not null default '[]'::jsonb,
  related jsonb not null default '[]'::jsonb,
  guide_group text not null default '',
  calc_tip text not null default '',
  demo jsonb not null default '{}'::jsonb,
  seo_title text not null default '',
  seo_description text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- Guides ----------
create table if not exists public.guides (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  status text not null default 'draft' check (status in ('published', 'draft')),
  scraper_slug text not null default '',
  date date not null default current_date,
  read_time text not null default '',
  title text not null default '',
  description text not null default '',
  answer text not null default '',
  cover_image text not null default '',
  toc jsonb not null default '[]'::jsonb,
  body text not null default '',
  faq jsonb not null default '[]'::jsonb,
  cta text not null default '',
  seo_title text not null default '',
  seo_description text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists guides_date_idx on public.guides (date desc);

-- ---------- Leads from the free-pilot form ----------
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null check (char_length(name) between 1 and 200),
  email text not null check (char_length(email) between 3 and 320),
  sites text not null default '' check (char_length(sites) <= 2000),
  fields text not null default '' check (char_length(fields) <= 5000),
  frequency text not null default '' check (char_length(frequency) <= 100),
  budget text not null default '' check (char_length(budget) <= 100),
  page text not null default '' check (char_length(page) <= 300),
  status text not null default 'new' check (status in ('new', 'contacted', 'won', 'lost', 'spam')),
  notes text not null default ''
);
create index if not exists leads_created_idx on public.leads (created_at desc);

-- updated_at triggers
do $$
declare t text;
begin
  foreach t in array array['profiles', 'settings', 'menus', 'pages', 'scrapers', 'guides'] loop
    execute format('drop trigger if exists touch_updated_at on public.%I', t);
    execute format('create trigger touch_updated_at before update on public.%I for each row execute function public.touch_updated_at()', t);
  end loop;
end $$;

-- ---------- Row level security ----------
alter table public.profiles enable row level security;
alter table public.settings enable row level security;
alter table public.menus enable row level security;
alter table public.pages enable row level security;
alter table public.scrapers enable row level security;
alter table public.guides enable row level security;
alter table public.leads enable row level security;

-- profiles
drop policy if exists "profiles: read own or as editor" on public.profiles;
create policy "profiles: read own or as editor" on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_editor());
drop policy if exists "profiles: update own" on public.profiles;
create policy "profiles: update own" on public.profiles
  for update to authenticated using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());

-- settings and menus: public read, editor write
drop policy if exists "settings: public read" on public.settings;
create policy "settings: public read" on public.settings for select to anon, authenticated using (true);
drop policy if exists "settings: editor write" on public.settings;
create policy "settings: editor write" on public.settings for all to authenticated using (public.is_editor()) with check (public.is_editor());

drop policy if exists "menus: public read" on public.menus;
create policy "menus: public read" on public.menus for select to anon, authenticated using (true);
drop policy if exists "menus: editor write" on public.menus;
create policy "menus: editor write" on public.menus for all to authenticated using (public.is_editor()) with check (public.is_editor());

-- pages, scrapers, guides: public reads published rows, editors read and write everything
do $$
declare t text;
begin
  foreach t in array array['pages', 'scrapers', 'guides'] loop
    execute format('drop policy if exists "%s: public read published" on public.%I', t, t);
    execute format('create policy "%s: public read published" on public.%I for select to anon, authenticated using (status = ''published'' or public.is_editor())', t, t);
    execute format('drop policy if exists "%s: editor write" on public.%I', t, t);
    execute format('create policy "%s: editor write" on public.%I for all to authenticated using (public.is_editor()) with check (public.is_editor())', t, t);
  end loop;
end $$;

-- leads: anyone can submit, only editors can read or change
drop policy if exists "leads: anyone can submit" on public.leads;
create policy "leads: anyone can submit" on public.leads
  for insert to anon, authenticated with check (status = 'new' and notes = '');
drop policy if exists "leads: editor read" on public.leads;
create policy "leads: editor read" on public.leads for select to authenticated using (public.is_editor());
drop policy if exists "leads: editor update" on public.leads;
create policy "leads: editor update" on public.leads for update to authenticated using (public.is_editor()) with check (public.is_editor());
drop policy if exists "leads: editor delete" on public.leads;
create policy "leads: editor delete" on public.leads for delete to authenticated using (public.is_editor());

-- Newer Supabase projects don't grant API roles access to new tables automatically, so grant it here.
-- RLS above still decides which rows each role can see or change; service_role (the secret key) bypasses RLS.
grant usage on schema public to anon, authenticated, service_role;
grant select on public.settings, public.menus, public.pages, public.scrapers, public.guides to anon;
grant insert on public.leads to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant execute on function public.is_editor(), public.is_admin() to anon, authenticated, service_role;

-- ---------- Storage: one public bucket for images and files ----------
insert into storage.buckets (id, name, public, file_size_limit)
values ('media', 'media', true, 10485760)
on conflict (id) do update set public = true;

drop policy if exists "media: editors list" on storage.objects;
create policy "media: editors list" on storage.objects
  for select to authenticated using (bucket_id = 'media' and public.is_editor());
drop policy if exists "media: editors upload" on storage.objects;
create policy "media: editors upload" on storage.objects
  for insert to authenticated with check (bucket_id = 'media' and public.is_editor());
drop policy if exists "media: editors update" on storage.objects;
create policy "media: editors update" on storage.objects
  for update to authenticated using (bucket_id = 'media' and public.is_editor());
drop policy if exists "media: editors delete" on storage.objects;
create policy "media: editors delete" on storage.objects
  for delete to authenticated using (bucket_id = 'media' and public.is_editor());
