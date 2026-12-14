-- Support up to three decimal places (thousandths of a credit) for scraper pricing and credit ledger.
-- Run in the Supabase SQL editor after 0012_scraper_record_costing.sql. Safe to run again.
begin;

alter table public.billing_settings alter column default_cost_per_record type numeric(14, 3);
alter table public.scrapers
  alter column cost_per_record type numeric(14, 3),
  alter column price type numeric(14, 3);
alter table public.api_operations alter column cost_per_unit type numeric(14, 3);
alter table public.plans alter column credits type numeric(14, 3);
alter table public.payments alter column credits type numeric(14, 3);
alter table public.credit_accounts
  alter column balance type numeric(14, 3),
  alter column purchased type numeric(14, 3),
  alter column consumed type numeric(14, 3);
alter table public.usage_logs alter column cost type numeric(14, 3);
alter table public.credit_transactions
  alter column amount type numeric(14, 3),
  alter column balance_after type numeric(14, 3);

create or replace function public.adjust_credits(p_user uuid, p_amount numeric, p_reason text, p_actor uuid, p_request_key text)
returns numeric language plpgsql security definer set search_path = public as $$
declare a public.credit_accounts;
begin
  if char_length(btrim(coalesce(p_reason, ''))) < 3 then raise exception 'reason_required'; end if;
  p_amount := round(p_amount, 3);
  if p_amount = 0 then raise exception 'amount_required'; end if;
  if not exists (select 1 from public.profiles where id = p_user) then raise exception 'not_found'; end if;
  a := public.lock_account(p_user);
  if exists (select 1 from public.credit_transactions where user_id = p_user and request_key = p_request_key) then return a.balance; end if;
  return public.post_credits(p_user, case when p_amount > 0 then 'admin_add' else 'admin_deduct' end, p_amount, btrim(p_reason),
                             null, null, null, p_actor, p_request_key);
end;
$$;

create or replace function public.set_scraper_costing(p_slug text, p_cost_per_record numeric, p_unit text default null)
returns public.scrapers language plpgsql security definer set search_path = public as $$
declare sc public.scrapers; eff numeric; clean_unit text;
begin
  if p_cost_per_record is not null then
    p_cost_per_record := round(p_cost_per_record, 3);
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
  update public.api_operations set cost_per_unit = round(eff * records_per_unit, 3)
  where scraper_slug = p_slug and record_based;
  return sc;
end;
$$;

create or replace function public.set_default_cost_per_record(p_cost numeric)
returns numeric language plpgsql security definer set search_path = public as $$
begin
  if p_cost is null then raise exception 'bad_cost'; end if;
  p_cost := round(p_cost, 3);
  if p_cost < 0 or p_cost > 100000 then raise exception 'bad_cost'; end if;
  insert into public.billing_settings (id, default_cost_per_record) values (1, p_cost)
  on conflict (id) do update set default_cost_per_record = p_cost;
  update public.scrapers set price = p_cost where cost_per_record is null and run_on_platform;
  update public.api_operations op set cost_per_unit = round(p_cost * op.records_per_unit, 3)
  from public.scrapers sc
  where op.scraper_slug = sc.slug and sc.cost_per_record is null and op.record_based;
  return p_cost;
end;
$$;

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
        actual := round(p_records * (op.cost_per_unit / op.records_per_unit), 3);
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
    'adjust_credits(uuid, numeric, text, uuid, text)',
    'set_scraper_costing(text, numeric, text)',
    'set_default_cost_per_record(numeric)',
    'finish_usage(uuid, boolean, jsonb, int, text, int, int)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;

commit;
