-- Email for the free-pilot form: SMTP settings (admins only) and per-lead delivery status.
-- Run in the Supabase SQL editor after 0001_init.sql. Safe to run again.

-- ---------- Mail settings (a single row; holds the SMTP password, so admins only) ----------
create table if not exists public.mail_settings (
  id int primary key default 1 check (id = 1),
  enabled boolean not null default false,
  smtp_host text not null default '',
  smtp_port int not null default 587 check (smtp_port between 1 and 65535),
  smtp_secure boolean not null default false,
  smtp_user text not null default '',
  smtp_pass text not null default '',
  from_name text not null default '',
  from_email text not null default '',
  notify_to text not null default '',
  notify_subject text not null default 'New pilot request from {name}',
  autoreply_enabled boolean not null default false,
  autoreply_subject text not null default '',
  autoreply_body text not null default '',
  updated_at timestamptz not null default now()
);

drop trigger if exists touch_updated_at on public.mail_settings;
create trigger touch_updated_at before update on public.mail_settings for each row execute function public.touch_updated_at();

alter table public.mail_settings enable row level security;
drop policy if exists "mail_settings: admin only" on public.mail_settings;
create policy "mail_settings: admin only" on public.mail_settings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- No access for anonymous visitors. The server reads it with the secret key to send form emails.
revoke all on public.mail_settings from anon;
grant select, insert, update on public.mail_settings to authenticated;
grant all on public.mail_settings to service_role;

-- ---------- Delivery status on each lead ----------
alter table public.leads add column if not exists email_status text not null default '';
alter table public.leads add column if not exists email_error text not null default '';
-- Hash of the sender's IP, for rate limiting only (the IP itself is never stored).
alter table public.leads add column if not exists ip_hash text not null default '';
create index if not exists leads_ip_hash_idx on public.leads (ip_hash, created_at desc);
create index if not exists leads_email_idx on public.leads (email, created_at desc);
