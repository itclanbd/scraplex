-- Customer accounts, subscription plans, payments and the credit ledger.
-- Run in the Supabase SQL editor after 0006. Safe to run again.
--
-- Credits belong to the user, not to a subscription: they stay after it ends.
-- Every change to a balance goes through a function below. Each one locks the user's
-- credit account first, so parallel requests are applied one at a time, and writes a
-- ledger row in the same transaction. Only the server (service_role) may call them.

-- ---------- Customers ----------
-- Every new account is a customer with the CMS role 'none'. The server clears the flag when an
-- admin adds someone as staff. It isn't taken from sign-up data, which the caller controls.
alter table public.profiles add column if not exists is_customer boolean not null default false;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, is_customer)
  values (new.id, coalesce(new.email, ''), left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120), true)
  on conflict (id) do nothing;
  return new;
end;
$$;

create or replace function public.protect_profile_role()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.has_permission('users.manage') then
    new.role := old.role;
    new.active := old.active;
    new.is_customer := old.is_customer;
  end if;
  if new.email is distinct from old.email and auth.uid() is not null then
    new.email := old.email; -- email follows auth.users, not this table
  end if;
  return new;
end;
$$;

-- Now that anyone can sign up, only CMS users may list the roles.
drop policy if exists "roles: cms users read" on public.roles;
create policy "roles: cms users read" on public.roles for select to authenticated using (public.is_editor());

-- ---------- Tables ----------
create table if not exists public.billing_settings (
  id int primary key default 1 check (id = 1),
  payment_instructions text not null default ''
);
insert into public.billing_settings (id) values (1) on conflict (id) do nothing;

create table if not exists public.plans (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  description text not null default '',
  price numeric(12, 2) not null check (price >= 0),
  currency text not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  billing_interval text not null default 'month' check (billing_interval in ('month', 'year')),
  credits int not null check (credits > 0 and credits <= 100000000),
  features text[] not null default '{}',
  active boolean not null default false,
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- One row per purchase request. Plan details are copied so later plan edits don't rewrite history.
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete restrict,
  plan_id uuid not null references public.plans (id) on delete restrict,
  plan_name text not null,
  credits int not null check (credits > 0),
  billing_interval text not null check (billing_interval in ('month', 'year')),
  amount numeric(12, 2) not null check (amount >= 0),
  currency text not null,
  provider text not null default 'manual',
  reference text not null check (char_length(reference) between 3 and 200),
  note text not null default '' check (char_length(note) <= 1000),
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'rejected', 'cancelled')),
  review_note text not null default '',
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
-- One transaction reference can pay for one purchase.
create unique index if not exists payments_reference_idx on public.payments (provider, lower(reference)) where status in ('pending', 'confirmed');
create index if not exists payments_user_idx on public.payments (user_id, created_at desc);
create index if not exists payments_status_idx on public.payments (status, created_at desc);

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete restrict,
  plan_id uuid not null references public.plans (id) on delete restrict,
  plan_name text not null,
  -- 'active' with ends_at in the past means expired; it is marked so at the next purchase.
  status text not null default 'active' check (status in ('active', 'expired', 'cancelled', 'replaced')),
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null,
  cancelled_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists subscriptions_one_active_idx on public.subscriptions (user_id) where status = 'active';
create index if not exists subscriptions_user_idx on public.subscriptions (user_id, created_at desc);

create table if not exists public.credit_accounts (
  -- An account with no history goes with its user; any ledger row keeps both.
  user_id uuid primary key references public.profiles (id) on delete cascade,
  balance int not null default 0 check (balance >= 0),
  purchased bigint not null default 0,
  consumed bigint not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.api_operations (
  key text primary key,
  label text not null,
  cost_per_unit int not null check (cost_per_unit >= 0 and cost_per_unit <= 100000),
  enabled boolean not null default true
);
insert into public.api_operations (key, label, cost_per_unit) values
  ('shopee_product', 'Shopee product details', 1),
  ('shopee_category_top', 'Shopee category top sales (per page)', 5),
  ('shopee_seller_top', 'Shopee seller centre top products', 2)
on conflict (key) do nothing;

create table if not exists public.usage_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete restrict,
  operation text not null references public.api_operations (key),
  params jsonb not null default '{}'::jsonb,
  cost int not null check (cost >= 0),
  status text not null default 'pending' check (status in ('pending', 'success', 'failed')),
  request_key text not null check (char_length(request_key) between 8 and 100),
  http_status int,
  error text not null default '',
  result jsonb,
  duration_ms int,
  created_at timestamptz not null default now(),
  finished_at timestamptz,
  unique (user_id, request_key)
);
create index if not exists usage_user_idx on public.usage_logs (user_id, created_at desc);
create index if not exists usage_created_idx on public.usage_logs (created_at desc);

create table if not exists public.credit_transactions (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete restrict,
  type text not null check (type in ('purchase', 'usage', 'refund', 'admin_add', 'admin_deduct')),
  amount int not null check (amount <> 0),
  balance_after int not null check (balance_after >= 0),
  reason text not null default '',
  payment_id uuid references public.payments (id),
  subscription_id uuid references public.subscriptions (id),
  usage_id uuid references public.usage_logs (id),
  actor_id uuid,
  request_key text,
  created_at timestamptz not null default now()
);
create unique index if not exists credit_tx_payment_idx on public.credit_transactions (payment_id) where type = 'purchase';
create unique index if not exists credit_tx_usage_idx on public.credit_transactions (usage_id, type) where usage_id is not null;
create unique index if not exists credit_tx_request_idx on public.credit_transactions (user_id, request_key) where request_key is not null;
create index if not exists credit_tx_user_idx on public.credit_transactions (user_id, id desc);

-- Admin actions already done, so a repeated request changes nothing.
create table if not exists public.admin_requests (
  user_id uuid not null references public.profiles (id) on delete cascade,
  request_key text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, request_key)
);
alter table public.admin_requests enable row level security;
revoke all on public.admin_requests from anon, authenticated;
grant all on public.admin_requests to service_role;

-- The ledger is append-only.
create or replace function public.forbid_change()
returns trigger language plpgsql as $$
begin
  raise exception 'The credit ledger cannot be changed.';
end;
$$;
drop trigger if exists ledger_append_only on public.credit_transactions;
create trigger ledger_append_only before update or delete on public.credit_transactions for each row execute function public.forbid_change();

drop trigger if exists touch_updated_at on public.plans;
create trigger touch_updated_at before update on public.plans for each row execute function public.touch_updated_at();
drop trigger if exists touch_updated_at on public.credit_accounts;
create trigger touch_updated_at before update on public.credit_accounts for each row execute function public.touch_updated_at();

-- ---------- Money functions ----------
-- Errors are raised as short codes; src/lib/billing/service.ts turns them into messages.

create or replace function public.lock_account(p_user uuid)
returns public.credit_accounts language plpgsql security definer set search_path = public as $$
declare a public.credit_accounts;
begin
  insert into public.credit_accounts (user_id) values (p_user) on conflict (user_id) do nothing;
  select * into a from public.credit_accounts where user_id = p_user for update;
  return a;
end;
$$;

-- The one place a balance changes. The caller must hold the account lock.
create or replace function public.post_credits(
  p_user uuid, p_type text, p_amount int, p_reason text,
  p_payment uuid default null, p_subscription uuid default null, p_usage uuid default null,
  p_actor uuid default null, p_request_key text default null)
returns int language plpgsql security definer set search_path = public as $$
declare bal int;
begin
  update public.credit_accounts set
    balance = balance + p_amount,
    purchased = purchased + case when p_type = 'purchase' then p_amount else 0 end,
    consumed = consumed - case when p_type in ('usage', 'refund') then p_amount else 0 end
  where user_id = p_user and balance + p_amount >= 0
  returning balance into bal;
  if bal is null then raise exception 'insufficient_credits'; end if;
  insert into public.credit_transactions (user_id, type, amount, balance_after, reason, payment_id, subscription_id, usage_id, actor_id, request_key)
  values (p_user, p_type, p_amount, bal, p_reason, p_payment, p_subscription, p_usage, p_actor, p_request_key);
  return bal;
end;
$$;

-- Same plan while still running: add a period to the end. Otherwise a new period from now.
create or replace function public.apply_subscription(p_user uuid, p_plan uuid, p_name text, p_interval text)
returns uuid language plpgsql security definer set search_path = public as $$
declare cur public.subscriptions; step interval; new_id uuid;
begin
  step := case p_interval when 'year' then interval '1 year' else interval '1 month' end;
  select * into cur from public.subscriptions where user_id = p_user and status = 'active' for update;
  if cur.id is not null and cur.plan_id = p_plan and cur.ends_at > now() then
    update public.subscriptions set ends_at = cur.ends_at + step, plan_name = p_name where id = cur.id;
    return cur.id;
  end if;
  update public.subscriptions set status = case when ends_at <= now() then 'expired' else 'replaced' end
  where user_id = p_user and status = 'active';
  insert into public.subscriptions (user_id, plan_id, plan_name, ends_at) values (p_user, p_plan, p_name, now() + step) returning id into new_id;
  return new_id;
end;
$$;

create or replace function public.create_payment(p_user uuid, p_plan uuid, p_reference text, p_note text)
returns public.payments language plpgsql security definer set search_path = public as $$
declare pl public.plans; pay public.payments;
begin
  if not exists (select 1 from public.profiles where id = p_user and active) then raise exception 'account_suspended'; end if;
  perform public.lock_account(p_user);
  select * into pl from public.plans where id = p_plan and active;
  if pl.id is null then raise exception 'plan_unavailable'; end if;
  if (select count(*) from public.payments where user_id = p_user and status = 'pending') >= 3 then raise exception 'too_many_pending'; end if;
  insert into public.payments (user_id, plan_id, plan_name, credits, billing_interval, amount, currency, reference, note)
  values (p_user, pl.id, pl.name, pl.credits, pl.billing_interval, pl.price, pl.currency, btrim(p_reference), btrim(p_note))
  returning * into pay;
  return pay;
end;
$$;

-- Confirming twice is harmless: the second call returns the payment unchanged.
-- A payment gateway's webhook should call this after verifying the signature and amount.
create or replace function public.confirm_payment(p_payment uuid, p_actor uuid)
returns public.payments language plpgsql security definer set search_path = public as $$
declare pay public.payments; sub uuid;
begin
  select * into pay from public.payments where id = p_payment for update;
  if pay.id is null then raise exception 'not_found'; end if;
  if pay.status = 'confirmed' then return pay; end if;
  if pay.status <> 'pending' then raise exception 'payment_not_pending'; end if;
  perform public.lock_account(pay.user_id);
  sub := public.apply_subscription(pay.user_id, pay.plan_id, pay.plan_name, pay.billing_interval);
  perform public.post_credits(pay.user_id, 'purchase', pay.credits, pay.plan_name || ' plan', pay.id, sub, null, p_actor);
  update public.payments set status = 'confirmed', reviewed_by = p_actor, reviewed_at = now() where id = pay.id returning * into pay;
  return pay;
end;
$$;

create or replace function public.adjust_credits(p_user uuid, p_amount int, p_reason text, p_actor uuid, p_request_key text)
returns int language plpgsql security definer set search_path = public as $$
declare a public.credit_accounts;
begin
  if char_length(btrim(coalesce(p_reason, ''))) < 3 then raise exception 'reason_required'; end if;
  if p_amount = 0 then raise exception 'amount_required'; end if;
  if not exists (select 1 from public.profiles where id = p_user) then raise exception 'not_found'; end if;
  a := public.lock_account(p_user);
  if exists (select 1 from public.credit_transactions where user_id = p_user and request_key = p_request_key) then return a.balance; end if;
  return public.post_credits(p_user, case when p_amount > 0 then 'admin_add' else 'admin_deduct' end, p_amount, btrim(p_reason),
                             null, null, null, p_actor, p_request_key);
end;
$$;

-- An admin starts (or renews) a plan for someone, with or without its credits.
create or replace function public.admin_subscribe(p_user uuid, p_plan uuid, p_grant boolean, p_actor uuid, p_request_key text)
returns uuid language plpgsql security definer set search_path = public as $$
declare pl public.plans; sub uuid;
begin
  select * into pl from public.plans where id = p_plan;
  if pl.id is null or not exists (select 1 from public.profiles where id = p_user) then raise exception 'not_found'; end if;
  perform public.lock_account(p_user);
  insert into public.admin_requests (user_id, request_key) values (p_user, p_request_key) on conflict do nothing;
  if not found then
    select id into sub from public.subscriptions where user_id = p_user and status = 'active';
    return sub;
  end if;
  sub := public.apply_subscription(p_user, pl.id, pl.name, pl.billing_interval);
  if p_grant then
    perform public.post_credits(p_user, 'admin_add', pl.credits, pl.name || ' plan activated by an admin', null, sub, null, p_actor, p_request_key);
  end if;
  return sub;
end;
$$;

create or replace function public.extend_subscription(p_subscription uuid, p_days int)
returns public.subscriptions language plpgsql security definer set search_path = public as $$
declare s public.subscriptions;
begin
  if p_days < 1 or p_days > 3660 then raise exception 'bad_days'; end if;
  select * into s from public.subscriptions where id = p_subscription;
  if s.id is null then raise exception 'not_found'; end if;
  perform public.lock_account(s.user_id);
  if exists (select 1 from public.subscriptions where user_id = s.user_id and status = 'active' and id <> s.id) then
    raise exception 'another_active';
  end if;
  update public.subscriptions set status = 'active', cancelled_at = null, ends_at = greatest(ends_at, now()) + make_interval(days => p_days)
  where id = s.id returning * into s;
  return s;
end;
$$;

-- ---------- API usage ----------
-- Refunds calls the server never settled (crash or timeout). Longer than any request can run.
create or replace function public.reclaim_stale_usage(p_user uuid)
returns int language plpgsql security definer set search_path = public as $$
declare u public.usage_logs; n int := 0;
begin
  if not exists (select 1 from public.usage_logs where user_id = p_user and status = 'pending' and created_at < now() - interval '15 minutes') then
    return 0;
  end if;
  perform public.lock_account(p_user);
  for u in select * from public.usage_logs where user_id = p_user and status = 'pending' and created_at < now() - interval '15 minutes' for update loop
    update public.usage_logs set status = 'failed', error = 'The request did not finish. Credits were returned.', finished_at = now() where id = u.id;
    if u.cost > 0 then perform public.post_credits(u.user_id, 'refund', u.cost, 'Request did not finish', null, null, u.id); end if;
    n := n + 1;
  end loop;
  return n;
end;
$$;

-- Takes the credits before the API is called. The same request key is never charged twice.
create or replace function public.start_usage(p_user uuid, p_operation text, p_units int, p_params jsonb, p_request_key text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare op public.api_operations; u public.usage_logs; bal int; total int;
begin
  if not exists (select 1 from public.profiles where id = p_user and active) then raise exception 'account_suspended'; end if;
  perform public.lock_account(p_user); -- first, so two copies of one request queue up here
  perform public.reclaim_stale_usage(p_user);
  select * into u from public.usage_logs where user_id = p_user and request_key = p_request_key;
  if u.id is not null then
    select balance into bal from public.credit_accounts where user_id = p_user;
    return jsonb_build_object('replayed', true, 'balance', bal, 'usage', to_jsonb(u));
  end if;
  select * into op from public.api_operations where key = p_operation and enabled;
  if op.key is null then raise exception 'operation_disabled'; end if;
  if p_units < 1 or p_units > 100 then raise exception 'bad_units'; end if;
  if (select count(*) from public.usage_logs where user_id = p_user and created_at > now() - interval '1 minute') >= 20 then
    raise exception 'rate_limited';
  end if;
  total := op.cost_per_unit * p_units;
  insert into public.usage_logs (user_id, operation, params, cost, request_key) values (p_user, p_operation, p_params, total, p_request_key) returning * into u;
  if total > 0 then
    bal := public.post_credits(p_user, 'usage', -total, op.label, null, null, u.id);
  else
    select balance into bal from public.credit_accounts where user_id = p_user;
  end if;
  return jsonb_build_object('replayed', false, 'balance', bal, 'usage', to_jsonb(u));
end;
$$;

-- Settles a call once: keeps the charge on success, returns it on failure.
create or replace function public.finish_usage(p_usage uuid, p_ok boolean, p_result jsonb, p_http int, p_error text, p_ms int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare u public.usage_logs; bal int; owner uuid;
begin
  select user_id into owner from public.usage_logs where id = p_usage;
  if owner is null then raise exception 'not_found'; end if;
  perform public.lock_account(owner);
  select * into u from public.usage_logs where id = p_usage for update;
  if u.status = 'pending' then
    update public.usage_logs set status = case when p_ok then 'success' else 'failed' end, result = p_result, http_status = p_http,
      error = left(coalesce(p_error, ''), 500), duration_ms = p_ms, finished_at = now()
    where id = u.id returning * into u;
    if not p_ok and u.cost > 0 then perform public.post_credits(owner, 'refund', u.cost, 'Request failed', null, null, u.id); end if;
  end if;
  select balance into bal from public.credit_accounts where user_id = owner;
  return jsonb_build_object('balance', bal, 'usage', to_jsonb(u));
end;
$$;

-- ---------- Numbers for the dashboards ----------
create or replace function public.usage_stats(p_user uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(t order by t.operation), '[]'::jsonb) from (
    select operation, count(*) filter (where status = 'success') as succeeded, count(*) filter (where status = 'failed') as failed,
           coalesce(sum(cost) filter (where status = 'success'), 0) as credits
    from public.usage_logs where user_id = p_user and created_at > now() - interval '30 days' group by operation
  ) t;
$$;

create or replace function public.billing_stats()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'customers', (select count(*) from public.profiles where is_customer and role = 'none'),
    'pending_payments', (select count(*) from public.payments where status = 'pending'),
    'active_subscriptions', (select count(*) from public.subscriptions where status = 'active' and ends_at > now()),
    'credits_outstanding', (select coalesce(sum(balance), 0) from public.credit_accounts),
    'calls_24h', (select count(*) from public.usage_logs where created_at > now() - interval '24 hours'),
    'failures_24h', (select count(*) from public.usage_logs where status = 'failed' and created_at > now() - interval '24 hours'));
$$;

-- ---------- Who can see and do what ----------
-- Signed-in users only ever read. Writes happen on the server with the secret key.
do $$
declare t text;
begin
  foreach t in array array['billing_settings', 'plans', 'payments', 'subscriptions', 'credit_accounts', 'api_operations', 'usage_logs', 'credit_transactions'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
  foreach t in array array['payments', 'subscriptions', 'credit_accounts', 'usage_logs', 'credit_transactions'] loop
    execute format('drop policy if exists "%s: own or billing staff" on public.%I', t, t);
    execute format('create policy "%s: own or billing staff" on public.%I for select to authenticated using (user_id = auth.uid() or public.has_permission(''billing.view''))', t, t);
  end loop;
end $$;

drop policy if exists "plans: active or billing staff" on public.plans;
create policy "plans: active or billing staff" on public.plans for select to authenticated using (active or public.has_permission('billing.view'));
drop policy if exists "api_operations: signed in" on public.api_operations;
create policy "api_operations: signed in" on public.api_operations for select to authenticated using (true);
drop policy if exists "billing_settings: signed in" on public.billing_settings;
create policy "billing_settings: signed in" on public.billing_settings for select to authenticated using (true);

do $$
declare f text;
begin
  foreach f in array array[
    'lock_account(uuid)', 'post_credits(uuid, text, int, text, uuid, uuid, uuid, uuid, text)', 'apply_subscription(uuid, uuid, text, text)',
    'create_payment(uuid, uuid, text, text)', 'confirm_payment(uuid, uuid)', 'adjust_credits(uuid, int, text, uuid, text)',
    'admin_subscribe(uuid, uuid, boolean, uuid, text)', 'extend_subscription(uuid, int)', 'reclaim_stale_usage(uuid)',
    'start_usage(uuid, text, int, jsonb, text)', 'finish_usage(uuid, boolean, jsonb, int, text, int)', 'usage_stats(uuid)', 'billing_stats()'
  ] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
