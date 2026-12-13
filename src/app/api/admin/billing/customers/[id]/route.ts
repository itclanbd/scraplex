import { body, isUuid } from "@/lib/account";
import { fail, json } from "@/lib/admin-api";
import { billingRoute, must } from "@/lib/billing/admin";

const FOREVER = "876000h"; // about 100 years

/* GET: one user's profile, balance and history. PUT: rename, suspend or restore a customer. */
export const GET = billingRoute("billing.view", async ({ db, params }) => {
  const id = params.id;
  if (!isUuid(id)) return fail("Not found.", 404);
  const profile = must(await db.from("profiles").select("id, email, full_name, active, is_customer, role, created_at").eq("id", id).maybeSingle());
  if (!profile) return fail("Not found.", 404);
  const mine = (t: string, cols = "*", order = "created_at") => db.from(t).select(cols).eq("user_id", id).order(order, { ascending: false }).limit(50);
  const [account, subscriptions, payments, transactions, usage] = await Promise.all([
    db.from("credit_accounts").select("*").eq("user_id", id).maybeSingle(),
    mine("subscriptions"), mine("payments"), mine("credit_transactions", "*", "id"),
    mine("usage_logs", "id, operation, params, cost, status, error, created_at"),
  ]);
  return json({
    profile, account: must(account) || { balance: 0, purchased: 0, consumed: 0 },
    subscriptions: must(subscriptions), payments: must(payments), transactions: must(transactions), usage: must(usage),
  });
});

export const PUT = billingRoute("billing.manage", async ({ req, db, params, ctx }) => {
  const id = params.id;
  if (!isUuid(id)) return fail("Not found.", 404);
  const b = await body(req);
  const target = must(await db.from("profiles").select("role, active, is_customer").eq("id", id).maybeSingle());
  if (!target) return fail("Not found.", 404);
  // Staff accounts are managed under Users, with its own rules.
  if (id === ctx.userId || target.role !== "none") return fail("This is a staff account. Manage it under Users.", 403);
  const update: Record<string, unknown> = {};
  if ("full_name" in b) update.full_name = String(b.full_name || "").trim().slice(0, 120);
  if ("active" in b && !!b.active !== target.active) {
    const { error } = await db.auth.admin.updateUserById(id, { ban_duration: b.active ? "none" : FOREVER });
    if (error) return fail(error.message);
    update.active = !!b.active;
  }
  if (Object.keys(update).length) must(await db.from("profiles").update(update).eq("id", id));
  return json({ ok: true });
});
