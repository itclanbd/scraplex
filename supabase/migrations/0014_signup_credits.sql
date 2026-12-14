-- Configurable default credits granted to newly registered customers.
-- Run in the Supabase SQL editor after 0013_three_decimal_credits.sql. Safe to run again.
begin;

alter table public.billing_settings
  add column if not exists signup_credits numeric(14, 3) not null default 10
  check (signup_credits >= 0 and signup_credits <= 1000000);

do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'signup_bonus_granted'
  ) then
    alter table public.profiles add column signup_bonus_granted boolean not null default false;
    -- Existing accounts already registered prior to this setting.
    update public.profiles set signup_bonus_granted = true;
  end if;
end $$;

alter table public.credit_transactions drop constraint if exists credit_transactions_type_check;
alter table public.credit_transactions
  add constraint credit_transactions_type_check
  check (type in ('purchase', 'usage', 'usage_adjust', 'refund', 'signup_bonus', 'admin_add', 'admin_deduct'));

create or replace function public.protect_profile_role()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.has_permission('users.manage') then
    new.role := old.role;
    new.active := old.active;
    new.is_customer := old.is_customer;
  end if;
  if auth.uid() is not null then
    new.signup_bonus_granted := old.signup_bonus_granted;
  end if;
  if new.email is distinct from old.email and auth.uid() is not null then
    new.email := old.email; -- email follows auth.users, not this table
  end if;
  return new;
end;
$$;

-- Public-safe reader for the registration bonus shown on /signup.
create or replace function public.public_signup_credits()
returns numeric language sql stable security definer set search_path = public as $$
  select coalesce((select signup_credits from public.billing_settings where id = 1), 0);
$$;
revoke execute on function public.public_signup_credits() from public;
grant execute on function public.public_signup_credits() to anon, authenticated, service_role;

-- Grants welcome credits once to a newly registered active customer.
create or replace function public.grant_signup_credits(p_user uuid)
returns numeric language plpgsql security definer set search_path = public as $$
declare
  prof public.profiles;
  a public.credit_accounts;
  bonus numeric;
begin
  select * into prof from public.profiles where id = p_user for update;
  if prof.id is null or prof.signup_bonus_granted or not prof.active or not prof.is_customer or prof.role <> 'none' then
    return coalesce((select balance from public.credit_accounts where user_id = p_user), 0);
  end if;
  update public.profiles set signup_bonus_granted = true where id = p_user;
  select coalesce(signup_credits, 0) into bonus from public.billing_settings where id = 1;
  if coalesce(bonus, 0) <= 0 then
    return coalesce((select balance from public.credit_accounts where user_id = p_user), 0);
  end if;
  a := public.lock_account(p_user);
  if exists (select 1 from public.credit_transactions where user_id = p_user and request_key = 'signup_bonus') then
    return a.balance;
  end if;
  return public.post_credits(p_user, 'signup_bonus', bonus, 'Welcome bonus on registration', null, null, null, null, 'signup_bonus');
end;
$$;

revoke execute on function public.grant_signup_credits(uuid) from public, anon, authenticated;
grant execute on function public.grant_signup_credits(uuid) to service_role;

commit;
