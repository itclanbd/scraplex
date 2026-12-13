-- Credits can have one decimal, so that 1 credit covers 10 products.
-- Run in the Supabase SQL editor after 0008_platform_scrapers.sql. Safe to run again.
begin;

-- New prices and the text that quotes them, applied only the first time (while costs are whole numbers).
do $$
begin
  if (select data_type from information_schema.columns
      where table_schema = 'public' and table_name = 'api_operations' and column_name = 'cost_per_unit') = 'integer' then
    alter table public.api_operations alter column cost_per_unit type numeric(14, 1);
    update public.api_operations set cost_per_unit = 0.1 where key = 'shopee_product';
    update public.api_operations set cost_per_unit = 6 where key = 'shopee_category_top';
  end if;
end $$;

alter table public.plans alter column credits type numeric(14, 1);
alter table public.payments alter column credits type numeric(14, 1);
alter table public.credit_accounts
  alter column balance type numeric(14, 1),
  alter column purchased type numeric(14, 1),
  alter column consumed type numeric(14, 1);
alter table public.usage_logs alter column cost type numeric(14, 1);
alter table public.credit_transactions
  alter column amount type numeric(14, 1),
  alter column balance_after type numeric(14, 1);

update public.plans set features = array['Up to 10,000 products', 'A single product lookup costs 0.1 credit', 'A category page (60 products) costs 6 credits', 'Singapore and Malaysia', 'CSV and JSON downloads', 'Unused credits don''t expire']
  where name = 'Starter' and 'Up to 1,000 product lookups' = any(features);
update public.plans set features = array['Up to 40,000 products', 'A single product lookup costs 0.1 credit', 'A category page (60 products) costs 6 credits', 'Singapore and Malaysia', 'CSV and JSON downloads', 'Unused credits don''t expire']
  where name = 'Growth' and 'Up to 4,000 product lookups' = any(features);
update public.plans set features = array['Up to 130,000 products', 'A single product lookup costs 0.1 credit', 'A category page (60 products) costs 6 credits', 'Singapore and Malaysia', 'CSV and JSON downloads', 'Unused credits don''t expire']
  where name = 'Business' and 'Up to 13,000 product lookups' = any(features);

update public.scrapers set unit = '10 products',
    facts = replace(facts::text, 'From 1 credit', '1 credit per 10 products')::jsonb
  where slug = 'shopee-scraper' and unit = 'product';

-- The money functions again, with numeric amounts (whole-number variables would round).
drop function if exists public.post_credits(uuid, text, int, text, uuid, uuid, uuid, uuid, text);
drop function if exists public.adjust_credits(uuid, int, text, uuid, text);

create or replace function public.post_credits(
  p_user uuid, p_type text, p_amount numeric, p_reason text,
  p_payment uuid default null, p_subscription uuid default null, p_usage uuid default null,
  p_actor uuid default null, p_request_key text default null)
returns numeric language plpgsql security definer set search_path = public as $$
declare bal numeric;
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

create or replace function public.adjust_credits(p_user uuid, p_amount numeric, p_reason text, p_actor uuid, p_request_key text)
returns numeric language plpgsql security definer set search_path = public as $$
declare a public.credit_accounts;
begin
  if char_length(btrim(coalesce(p_reason, ''))) < 3 then raise exception 'reason_required'; end if;
  p_amount := round(p_amount, 1);
  if p_amount = 0 then raise exception 'amount_required'; end if;
  if not exists (select 1 from public.profiles where id = p_user) then raise exception 'not_found'; end if;
  a := public.lock_account(p_user);
  if exists (select 1 from public.credit_transactions where user_id = p_user and request_key = p_request_key) then return a.balance; end if;
  return public.post_credits(p_user, case when p_amount > 0 then 'admin_add' else 'admin_deduct' end, p_amount, btrim(p_reason),
                             null, null, null, p_actor, p_request_key);
end;
$$;

create or replace function public.start_usage(p_user uuid, p_operation text, p_units int, p_params jsonb, p_request_key text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare op public.api_operations; u public.usage_logs; bal numeric; total numeric;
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

create or replace function public.finish_usage(p_usage uuid, p_ok boolean, p_result jsonb, p_http int, p_error text, p_ms int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare u public.usage_logs; bal numeric; owner uuid;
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

do $$
declare f text;
begin
  foreach f in array array[
    'post_credits(uuid, text, numeric, text, uuid, uuid, uuid, uuid, text)', 'adjust_credits(uuid, numeric, text, uuid, text)',
    'start_usage(uuid, text, int, jsonb, text)', 'finish_usage(uuid, boolean, jsonb, int, text, int)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;

commit;
