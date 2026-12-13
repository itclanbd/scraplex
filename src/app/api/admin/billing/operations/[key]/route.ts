import { body } from "@/lib/account";
import { fail, json } from "@/lib/admin-api";
import { billingRoute, must } from "@/lib/billing/admin";

export const PUT = billingRoute("billing.manage", async ({ req, db, params }) => {
  const b = await body(req), cost = Number(b.cost_per_unit);
  if (!Number.isInteger(cost) || cost < 0 || cost > 100_000) return fail("The price is a whole number of credits, 0 or more.");
  const data = must(await db.from("api_operations").update({ cost_per_unit: cost, enabled: !!b.enabled }).eq("key", params.key).select().maybeSingle());
  return data ? json(data) : fail("Not found.", 404);
});
