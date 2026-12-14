-- Per-scraper record-based credit costing and dynamic settlement by actual records returned.
-- Run in the Supabase SQL editor after 0011_api_accounts.sql. Safe to run again.
begin;

alter table public.billing_settings
  add column if not exists default_cost_per_record numeric(14, 1) not null default 0.1
  check (default_cost_per_record >= 0 and default_cost_per_record <= 100000);

alter table public.scrapers
  add column if not exists cost_per_record numeric(14, 1)
  check (cost_per_record is null or (cost_per_record >= 0 and cost_per_record <= 100000));

alter table public.api_operations
  add column if not exists scraper_slug text references public.scrapers (slug) on update cascade on delete set null,
  add column if not exists records_per_unit int not null default 1 check (records_per_unit >= 1 and records_per_unit <= 10000),
  add column if not exists record_based boolean not null default true;

alter table public.usage_logs
  add column if not exists records int check (records is null or records >= 0);

alter table public.credit_transactions drop constraint if exists credit_transactions_type_check;
alter table public.credit_transactions
  add constraint credit_transactions_type_check
  check (type in ('purchase', 'usage', 'usage_adjust', 'refund', 'admin_add', 'admin_deduct'));

-- Seed Shopee scraper costing and link its operations.
update public.scrapers set
  cost_per_record = coalesce(cost_per_record, 0.1),
  price = case when run_on_platform and price = 1 and unit = '10 products' then 0.1 else price end,
  unit = case when run_on_platform and unit = '10 products' then 'product' else unit end
where slug = 'shopee-scraper';

update public.api_operations set
  scraper_slug = 'shopee-scraper',
  records_per_unit = case key
    when 'shopee_product' then 1
    when 'shopee_category_top' then 60
    when 'shopee_seller_top' then 20
    else records_per_unit
  end,
  record_based = true
where key in ('shopee_product', 'shopee_category_top', 'shopee_seller_top')
  and scraper_slug is null
  and exists (select 1 from public.scrapers where slug = 'shopee-scraper');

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
    consumed = consumed - case when p_type in ('usage', 'usage_adjust', 'refund') then p_amount else 0 end
  where user_id = p_user and balance + p_amount >= 0
  returning balance into bal;
  if bal is null then raise exception 'insufficient_credits'; end if;
  insert into public.credit_transactions (user_id, type, amount, balance_after, reason, payment_id, subscription_id, usage_id, actor_id, request_key)
  values (p_user, p_type, p_amount, bal, p_reason, p_payment, p_subscription, p_usage, p_actor, p_request_key);
  return bal;
end;
$$;

-- Public-safe reader for the fallback default per-record credit cost (never exposes payment instructions).
create or replace function public.public_default_cost_per_record()
returns numeric language sql stable security definer set search_path = public as $$
  select coalesce((select default_cost_per_record from public.billing_settings where id = 1), 0.1);
$$;
revoke execute on function public.public_default_cost_per_record() from public;
grant execute on function public.public_default_cost_per_record() to anon, authenticated, service_role;

-- Sets a scraper's per-record credit cost (null = use default) and syncs its linked operations.
create or replace function public.set_scraper_costing(p_slug text, p_cost_per_record numeric, p_unit text default null)
returns public.scrapers language plpgsql security definer set search_path = public as $$
declare sc public.scrapers; eff numeric; clean_unit text;
begin
  if p_cost_per_record is not null then
    p_cost_per_record := round(p_cost_per_record, 1);
    if p_cost_per_record < 0 or p_cost_per_record > 100000 then raise exception 'bad_cost'; end if;
  end if;
  clean_unit := nullif(left(btrim(coalesce(p_unit, '')), 40), '');
  select coalesce(p_cost_per_record, (select default_cost_per_record from public.billing_settings where id = 1), 0.1) into eff;
  update public.scrapers set
    cost_per_record = p_cost_per_record,
    unit = coalesce(clean_unit, unit),
    price = case when run_on_platform then eff else price end
  where slug = p_slug returning * into sc;
  if sc.id is null then raise exception 'not_found'; end if;
  update public.api_operations set cost_per_unit = round(eff * records_per_unit, 1)
  where scraper_slug = p_slug and record_based;
  return sc;
end;
$$;

-- Sets the default per-record credit cost and syncs scrapers/operations that inherit it.
create or replace function public.set_default_cost_per_record(p_cost numeric)
returns numeric language plpgsql security definer set search_path = public as $$
begin
  if p_cost is null then raise exception 'bad_cost'; end if;
  p_cost := round(p_cost, 1);
  if p_cost < 0 or p_cost > 100000 then raise exception 'bad_cost'; end if;
  insert into public.billing_settings (id, default_cost_per_record) values (1, p_cost)
  on conflict (id) do update set default_cost_per_record = p_cost;
  update public.scrapers set price = p_cost where cost_per_record is null and run_on_platform;
  update public.api_operations op set cost_per_unit = round(p_cost * op.records_per_unit, 1)
  from public.scrapers sc
  where op.scraper_slug = sc.slug and sc.cost_per_record is null and op.record_based;
  return p_cost;
end;
$$;

drop function if exists public.finish_usage(uuid, boolean, jsonb, int, text, int);
create or replace function public.finish_usage(
  p_usage uuid, p_ok boolean, p_result jsonb, p_http int, p_error text, p_ms int, p_records int default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare u public.usage_logs; op public.api_operations; bal numeric; owner uuid; actual numeric; diff numeric; extra numeric;
begin
  select user_id into owner from public.usage_logs where id = p_usage;
  if owner is null then raise exception 'not_found'; end if;
  perform public.lock_account(owner);
  select * into u from public.usage_logs where id = p_usage for update;
  if u.status = 'pending' then
    update public.usage_logs set
      status = case when p_ok then 'success' else 'failed' end,
      result = p_result,
      http_status = p_http,
      error = left(coalesce(p_error, ''), 500),
      duration_ms = p_ms,
      records = case when p_ok then p_records else 0 end,
      finished_at = now()
    where id = u.id returning * into u;
    if not p_ok then
      if u.cost > 0 then perform public.post_credits(owner, 'refund', u.cost, 'Request failed', null, null, u.id); end if;
    elsif p_records is not null and p_records >= 0 then
      select * into op from public.api_operations where key = u.operation;
      if op.record_based and op.records_per_unit > 0 then
        actual := round(p_records * (op.cost_per_unit / op.records_per_unit), 1);
        if actual < u.cost then
          diff := u.cost - actual;
          update public.usage_logs set cost = actual where id = u.id returning * into u;
          perform public.post_credits(owner, 'refund', diff,
            'Charged for ' || p_records || ' record' || case when p_records = 1 then '' else 's' end,
            null, null, u.id);
        elsif actual > u.cost then
          select balance into bal from public.credit_accounts where user_id = owner;
          extra := least(coalesce(bal, 0), actual - u.cost);
          if extra > 0 then
            update public.usage_logs set cost = u.cost + extra where id = u.id returning * into u;
            perform public.post_credits(owner, 'usage_adjust', -extra,
              'Extra records (' || p_records || ' total)',
              null, null, u.id);
          end if;
        end if;
      end if;
    end if;
  end if;
  select balance into bal from public.credit_accounts where user_id = owner;
  return jsonb_build_object('balance', bal, 'usage', to_jsonb(u));
end;
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'post_credits(uuid, text, numeric, text, uuid, uuid, uuid, uuid, text)',
    'set_scraper_costing(text, numeric, text)',
    'set_default_cost_per_record(numeric)',
    'finish_usage(uuid, boolean, jsonb, int, text, int, int)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;

commit;
