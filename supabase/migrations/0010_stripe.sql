-- Card payments with Stripe. Off until an administrator adds the keys under Billing.
-- Run in the Supabase SQL editor after 0009_decimal_credits.sql. Safe to run again.
begin;

-- Holds the Stripe keys. Only the server (service_role) may read or write it.
create table if not exists public.stripe_settings (
  id int primary key default 1 check (id = 1),
  enabled boolean not null default false,
  secret_key text not null default '',
  webhook_secret text not null default '',
  updated_at timestamptz not null default now()
);
insert into public.stripe_settings (id) values (1) on conflict (id) do nothing;
drop trigger if exists touch_updated_at on public.stripe_settings;
create trigger touch_updated_at before update on public.stripe_settings for each row execute function public.touch_updated_at();
alter table public.stripe_settings enable row level security;
revoke all on public.stripe_settings from anon, authenticated;
grant all on public.stripe_settings to service_role;

-- Records a paid checkout and adds its credits. A repeated call changes nothing: the checkout
-- session id is the payment reference, which is unique, and confirm_payment pays out once.
-- The server calls this only with what Stripe itself reported.
create or replace function public.record_stripe_payment(
  p_session text, p_user uuid, p_plan uuid, p_name text, p_credits numeric, p_interval text, p_amount numeric, p_currency text)
returns public.payments language plpgsql security definer set search_path = public as $$
declare pay public.payments;
begin
  insert into public.payments (user_id, plan_id, plan_name, credits, billing_interval, amount, currency, provider, reference)
  values (p_user, p_plan, p_name, p_credits, p_interval, p_amount, p_currency, 'stripe', p_session)
  on conflict (provider, lower(reference)) where status in ('pending', 'confirmed') do nothing;
  select * into pay from public.payments where provider = 'stripe' and lower(reference) = lower(p_session) and status in ('pending', 'confirmed');
  return public.confirm_payment(pay.id, null);
end;
$$;
revoke execute on function public.record_stripe_payment(text, uuid, uuid, text, numeric, text, numeric, text) from public, anon, authenticated;
grant execute on function public.record_stripe_payment(text, uuid, uuid, text, numeric, text, numeric, text) to service_role;

commit;
