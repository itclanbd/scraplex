/* Money rules, checked against a real Postgres. Needs local Postgres binaries. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { execFile, execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { promisify } from "node:util";

const run = promisify(execFile);
const dir = mkdtempSync(join(tmpdir(), "scx-db-"));
const PORT = "55432";
const psqlArgs = (q: string) => ["-h", dir, "-p", PORT, "-U", "postgres", "-d", "postgres", "-qtA", "-v", "ON_ERROR_STOP=1", "-c", q];
const sql = async (q: string) => (await run("psql", psqlArgs(q))).stdout.trim();
const fails = (q: string, re: RegExp) => assert.rejects(sql(q), (e: any) => re.test(e.stderr));
/** Runs a query as a signed-in user, the way Supabase would. */
const as = (id: string, q: string) => `set role authenticated; set request.jwt.claims = '{"sub":"${id}"}'; ${q}`;

let plan = "", prices = "";
const bin = () => execFileSync("bash", ["-c", "ls -d /usr/lib/postgresql/*/bin | sort -V | tail -1"]).toString().trim();

before(async () => {
  execFileSync(join(__dirname, "cluster.sh"), [dir, PORT], { stdio: "inherit" });
  plan = await sql("insert into plans (name, price, credits, active) values ('Starter', 10, 1000, true) returning id");
  prices = await sql("select string_agg(key || '=' || cost_per_unit, ',' order by key) from api_operations");
  // The older tests below count in whole credits.
  await sql("update api_operations set cost_per_unit = 1 where key = 'shopee_product'");
  await sql("update api_operations set cost_per_unit = 5 where key = 'shopee_category_top'");
});
after(() => { execFileSync(join(bin(), "pg_ctl"), ["-D", join(dir, "data"), "stop", "-m", "immediate"]); rmSync(dir, { recursive: true, force: true }); });

async function customer() {
  const id = randomUUID();
  await sql(`insert into auth.users (id, email, raw_user_meta_data) values ('${id}', '${id}@t.test', '{"customer":"true"}')`);
  return id;
}
const pay = (u: string, ref: string = randomUUID()) => sql(`select id from create_payment('${u}', '${plan}', '${ref}', '')`);
const confirm = (p: string) => sql(`select status from confirm_payment('${p}', null)`);
const balance = (u: string) => sql(`select coalesce((select balance from credit_accounts where user_id = '${u}'), 0)`).then(Number);
const start = (u: string, units = 1, key = randomUUID(), op = "shopee_product") =>
  sql(`select start_usage('${u}', '${op}', ${units}, '{}', '${key}')`).then(JSON.parse);
const finish = (id: string, ok: boolean) => sql(`select finish_usage('${id}', ${ok}, null, 200, '', 5)`).then(JSON.parse);
const grant = (u: string, n: number) => sql(`select adjust_credits('${u}', ${n}, 'test grant', null, '${randomUUID()}')`);

test("every sign-up is a customer with no CMS role, whatever it sends", async () => {
  const u = randomUUID();
  await sql(`insert into auth.users (id, email) values ('${u}', '${u}@t.test')`);
  assert.equal(await sql(`select role || ' ' || is_customer from profiles where id = '${u}'`), "none true");
});

test("confirming a payment twice allocates once", async () => {
  const u = await customer(), p = await pay(u);
  await confirm(p); await confirm(p);
  assert.equal(await balance(u), 1000);
  assert.equal(await sql(`select count(*) from credit_transactions where user_id = '${u}'`), "1");
});

test("parallel confirmations allocate once", async () => {
  const u = await customer(), p = await pay(u);
  await Promise.all(Array.from({ length: 6 }, () => confirm(p)));
  assert.equal(await balance(u), 1000);
});

test("credits carry over after expiry: 1000, use 600, buy again = 1400", async () => {
  const u = await customer();
  await confirm(await pay(u));
  await sql(`update api_operations set cost_per_unit = 6 where key = 'shopee_product'`);
  await finish((await start(u, 100)).usage.id, true);
  await sql(`update api_operations set cost_per_unit = 1 where key = 'shopee_product'`);
  await sql(`update subscriptions set ends_at = now() - interval '1 day' where user_id = '${u}'`);
  assert.equal(await balance(u), 400);
  await confirm(await pay(u));
  assert.equal(await balance(u), 1400);
  assert.equal(await sql(`select string_agg(status, ',' order by created_at) from subscriptions where user_id = '${u}'`), "expired,active");
  assert.equal(await sql(`select purchased || ' ' || consumed from credit_accounts where user_id = '${u}'`), "2000.000 600.000");
});

test("renewing early extends the end date", async () => {
  const u = await customer();
  await confirm(await pay(u)); await confirm(await pay(u));
  assert.equal(await sql(`select count(*) from subscriptions where user_id = '${u}'`), "1");
  assert.equal(await sql(`select ends_at > now() + interval '55 days' from subscriptions where user_id = '${u}'`), "t");
});

test("a payment reference can't be used twice", async () => {
  const u = await customer(), v = await customer();
  await pay(u, "TXN-ABC");
  await assert.rejects(pay(v, "txn-abc"), (e: any) => /payments_reference_idx/.test(e.stderr));
});

test("parallel calls never overdraw", async () => {
  const u = await customer(); await grant(u, 5);
  const r = await Promise.allSettled(Array.from({ length: 12 }, () => start(u)));
  assert.equal(r.filter(x => x.status === "fulfilled").length, 5);
  assert.equal(await balance(u), 0);
});

test("the same request key is charged once", async () => {
  const u = await customer(); await grant(u, 10);
  const key = randomUUID();
  const r = await Promise.all([start(u, 1, key), start(u, 1, key), start(u, 1, key)]);
  assert.equal(r.filter(x => !x.replayed).length, 1);
  assert.equal(await balance(u), 9);
});

test("a failed call is refunded once", async () => {
  const u = await customer(); await grant(u, 10);
  const { usage } = await start(u, 2, randomUUID(), "shopee_category_top");
  assert.equal(await balance(u), 0);
  await finish(usage.id, false); await finish(usage.id, false); await finish(usage.id, true);
  assert.equal(await balance(u), 10);
  assert.equal(await sql(`select consumed from credit_accounts where user_id = '${u}'`), "0.000");
});

test("a call that never finished is refunded", async () => {
  const u = await customer(); await grant(u, 3);
  const { usage } = await start(u);
  await sql(`update usage_logs set created_at = now() - interval '20 minutes' where id = '${usage.id}'`);
  await sql(`select reclaim_stale_usage('${u}')`);
  assert.equal(await balance(u), 3);
  await finish(usage.id, true);
  assert.equal(await balance(u), 3);
});

test("limits: suspension, rate, disabled operation, negative adjustment, missing reason", async () => {
  const u = await customer(); await grant(u, 100);
  await assert.rejects(grant(u, -101), (e: any) => /insufficient_credits/.test(e.stderr));
  await fails(`select adjust_credits('${u}', 1, '', null, 'k-00000001')`, /reason_required/);
  for (let i = 0; i < 20; i++) await start(u);
  await assert.rejects(start(u), (e: any) => /rate_limited/.test(e.stderr));
  await sql(`update profiles set active = false where id = '${u}'`);
  await assert.rejects(start(u), (e: any) => /account_suspended/.test(e.stderr));
  await sql(`update api_operations set enabled = false where key = 'shopee_seller_top'`);
  const v = await customer();
  await assert.rejects(start(v, 1, randomUUID(), "shopee_seller_top"), (e: any) => /operation_disabled/.test(e.stderr));
});

test("adjusting with the same request key applies once", async () => {
  const u = await customer(), k = randomUUID();
  await sql(`select adjust_credits('${u}', 7, 'bonus', null, '${k}')`); await sql(`select adjust_credits('${u}', 7, 'bonus', null, '${k}')`);
  assert.equal(await balance(u), 7);
});

test("the ledger can't be edited", async () => {
  const u = await customer(); await grant(u, 1);
  await fails(`update credit_transactions set amount = 99 where user_id = '${u}'`, /cannot be changed/);
  await fails(`delete from credit_transactions where user_id = '${u}'`, /cannot be changed/);
});

test("customers see only their own rows and can't change money", async () => {
  const a = await customer(), b = await customer();
  await grant(a, 5); await grant(b, 9);
  assert.equal(await sql(as(a, "select string_agg(balance::text, ',') from credit_accounts")), "5.000");
  await fails(as(a, "update credit_accounts set balance = 1000000"), /permission denied/);
  await fails(as(a, `select adjust_credits('${a}', 100, 'free money', null, 'k-00000002')`), /permission denied/);
  await fails(as(a, `select post_credits('${a}', 'purchase', 100, 'x')`), /permission denied/);
  assert.equal(await sql(as(a, "select count(*) from roles")), "0");
  await sql(as(a, `update profiles set role = 'admin', is_customer = false where id = '${a}'`));
  assert.equal(await sql(`select role || ' ' || is_customer from profiles where id = '${a}'`), "none true");
});

test("looking at your account leaves a user deletable; credit history doesn't", async () => {
  const idle = await customer(), used = await customer();
  await sql(`select reclaim_stale_usage('${idle}')`);
  await sql(`delete from profiles where id = '${idle}'`);
  await grant(used, 1);
  await fails(`delete from profiles where id = '${used}'`, /violates foreign key/);
});

test("repeating an admin activation, with or without credits, adds one period", async () => {
  for (const grantCredits of [false, true]) {
    const u = await customer(), k = randomUUID();
    const activate = () => sql(`select admin_subscribe('${u}', '${plan}', ${grantCredits}, null, '${k}')`);
    await activate(); await activate();
    assert.equal(await sql(`select ends_at < now() + interval '40 days' from subscriptions where user_id = '${u}'`), "t");
    assert.equal(await balance(u), grantCredits ? 1000 : 0);
  }
});

test("1 credit covers 10 products: a lookup is 0.1 and a 60-product page is 6", () => {
  assert.equal(prices, "shopee_category_top=6.000,shopee_product=0.100,shopee_seller_top=2.000");
});

test("tenths of a credit add up exactly and are refunded exactly", async () => {
  const u = await customer();
  await grant(u, 1);
  await sql("update api_operations set cost_per_unit = 0.1 where key = 'shopee_product'");
  try {
    const failed = await start(u);
    assert.equal(failed.balance, 0.9);
    assert.equal((await finish(failed.usage.id, false)).balance, 1);
    for (let i = 0; i < 10; i++) await finish((await start(u)).usage.id, true);
    assert.equal(await balance(u), 0);
    await assert.rejects(start(u), (e: any) => /insufficient_credits/.test(e.stderr));
    await grant(u, 0.5);
    assert.equal(await balance(u), 0.5);
  } finally {
    await sql("update api_operations set cost_per_unit = 1 where key = 'shopee_product'");
  }
});

test("a Stripe checkout pays out once, however often it is reported", async () => {
  const u = await customer();
  const q = `select status from record_stripe_payment('cs_test_${u}', '${u}', '${plan}', 'Starter', 1000, 'month', 9, 'USD')`;
  await Promise.all(Array.from({ length: 6 }, () => sql(q)));
  await sql(q);
  assert.equal(Number(await balance(u)), 1000);
  assert.equal(await sql(`select count(*) || ' ' || min(provider) || ' ' || min(status) from payments where user_id = '${u}'`), "1 stripe confirmed");
});

test("customers can't record Stripe payments or read the keys", async () => {
  const u = await customer();
  await fails(as(u, `select record_stripe_payment('cs_x_123', '${u}', '${plan}', 'Starter', 1000, 'month', 9, 'USD')`), /permission denied/);
  await fails(as(u, "select secret_key from stripe_settings"), /permission denied/);
});

test("per-scraper record costing updates scraper, operations, and settles by returned records", async () => {
  const u = await customer();
  await grant(u, 20);
  await sql("update api_operations set enabled = true where key = 'shopee_seller_top'");
  try {
    await sql("select set_scraper_costing('shopee-scraper', 0.2, 'product')");
    assert.equal(
      await sql("select string_agg(key || '=' || cost_per_unit, ',' order by key) from api_operations where scraper_slug = 'shopee-scraper'"),
      "shopee_category_top=12.000,shopee_product=0.200,shopee_seller_top=4.000"
    );
    assert.equal(await sql("select price || ' ' || cost_per_record || ' ' || unit from scrapers where slug = 'shopee-scraper'"), "0.200 0.200 product");

    // Category top reserves 12.0 for 60 records/page, but only 25 records come back -> settles at 5.0 credits.
    const cat = await start(u, 1, randomUUID(), "shopee_category_top");
    assert.equal(cat.balance, 8);
    const doneCat = await sql(`select finish_usage('${cat.usage.id}', true, '{"items":[]}'::jsonb, 200, '', 10, 25)`).then(JSON.parse);
    assert.equal(doneCat.balance, 15);
    assert.equal(doneCat.usage.cost, 5);
    assert.equal(doneCat.usage.records, 25);

    // Seller top reserves 4.0 for 20 records, and 25 come back -> charges extra 1.0 -> 5.0 total.
    const sel = await start(u, 1, randomUUID(), "shopee_seller_top");
    assert.equal(sel.balance, 11);
    const doneSel = await sql(`select finish_usage('${sel.usage.id}', true, '[]'::jsonb, 200, '', 10, 25)`).then(JSON.parse);
    assert.equal(doneSel.balance, 10);
    assert.equal(doneSel.usage.cost, 5);
    assert.equal(doneSel.usage.records, 25);

    // Supports up to 3 decimal places for per-record pricing (e.g. 0.025 and 0.005).
    await sql("select set_default_cost_per_record(0.005)");
    assert.equal(await sql("select default_cost_per_record from billing_settings where id = 1"), "0.005");
    await sql("select set_scraper_costing('shopee-scraper', 0.025, 'product')");
    assert.equal(
      await sql("select string_agg(key || '=' || cost_per_unit, ',' order by key) from api_operations where scraper_slug = 'shopee-scraper'"),
      "shopee_category_top=1.500,shopee_product=0.025,shopee_seller_top=0.500"
    );
    const micro = await start(u, 1, randomUUID(), "shopee_category_top");
    const doneMicro = await sql(`select finish_usage('${micro.usage.id}', true, '{"items":[]}'::jsonb, 200, '', 10, 3)`).then(JSON.parse);
    assert.equal(doneMicro.usage.cost, 0.075);
    assert.equal(doneMicro.balance, 9.925);
  } finally {
    await sql("select set_default_cost_per_record(0.1)");
    await sql("select set_scraper_costing('shopee-scraper', 0.1, 'product')");
    await sql("update api_operations set cost_per_unit = 1 where key = 'shopee_product'");
    await sql("update api_operations set cost_per_unit = 5 where key = 'shopee_category_top'");
  }
});

test("registration grants configurable default credits once to new customers only", async () => {
  assert.equal(Number(await sql("select public_signup_credits()")), 10);

  // Parallel calls for one newly registered customer grant 10 once.
  const u1 = await customer();
  await Promise.all(Array.from({ length: 5 }, () => sql(`select grant_signup_credits('${u1}')`)));
  assert.equal(await balance(u1), 10);
  assert.equal(await sql(`select count(*) || ' ' || min(type) from credit_transactions where user_id = '${u1}'`), "1 signup_bonus");

  // Tampering with signup_bonus_granted as the signed-in customer is ignored by protect_profile_role.
  await sql(as(u1, `update profiles set signup_bonus_granted = false where id = '${u1}'`));
  assert.equal(await sql(`select signup_bonus_granted from profiles where id = '${u1}'`), "t");
  await fails(as(u1, `select grant_signup_credits('${u1}')`), /permission denied/);

  // Changing signup_credits dynamically applies to new registrations.
  await sql("update billing_settings set signup_credits = 25.5 where id = 1");
  const u2 = await customer();
  await sql(`select grant_signup_credits('${u2}')`);
  assert.equal(await balance(u2), 25.5);
  // Existing customer u1 is unaffected even if called again.
  await sql(`select grant_signup_credits('${u1}')`);
  assert.equal(await balance(u1), 10);

  // Setting to 0 disables signup credits; staff and suspended users never receive them.
  await sql("update billing_settings set signup_credits = 0 where id = 1");
  const u3 = await customer();
  await sql(`select grant_signup_credits('${u3}')`);
  assert.equal(await balance(u3), 0);

  await sql("update billing_settings set signup_credits = 10 where id = 1");
  const staff = await customer();
  await sql(`update profiles set role = 'editor', is_customer = false where id = '${staff}'`);
  await sql(`select grant_signup_credits('${staff}')`);
  assert.equal(await balance(staff), 0);
  await sql(`delete from profiles where id = '${staff}'`);
});
