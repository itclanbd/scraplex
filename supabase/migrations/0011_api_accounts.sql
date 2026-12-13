-- Every customer gets their own account on the scraper APIs. This keeps the password the
-- server generated for it. Run in the Supabase SQL editor after 0010_stripe.sql. Safe to run again.
begin;

create table if not exists public.api_accounts (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  password text not null,
  created_at timestamptz not null default now()
);
-- Only the server (service_role) may read or write it.
alter table public.api_accounts enable row level security;
revoke all on public.api_accounts from anon, authenticated;
grant all on public.api_accounts to service_role;

commit;
