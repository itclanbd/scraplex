import { body } from "@/lib/account";
import { json } from "@/lib/admin-api";
import { billingRoute, must } from "@/lib/billing/admin";
import { rpc } from "@/lib/billing/service";

/* GET: headline numbers and the payment instructions. PUT: change the instructions. */
export const GET = billingRoute("billing.view", async ({ db }) => {
  const [stats, settings] = await Promise.all([rpc<object>("billing_stats"), db.from("billing_settings").select("payment_instructions").eq("id", 1).maybeSingle()]);
  return json({ ...stats, payment_instructions: must(settings)?.payment_instructions || "" });
});

export const PUT = billingRoute("billing.manage", async ({ req, db }) => {
  const payment_instructions = String((await body(req)).payment_instructions || "").slice(0, 2000);
  must(await db.from("billing_settings").upsert({ id: 1, payment_instructions }));
  return json({ ok: true });
});
