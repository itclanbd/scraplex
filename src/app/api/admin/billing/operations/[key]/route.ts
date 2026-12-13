import { body } from "@/lib/account";
import { fail, json } from "@/lib/admin-api";
import { billingRoute, must } from "@/lib/billing/admin";
import { isCredits } from "@/lib/billing/types";

export const PUT = billingRoute("billing.manage", async ({ req, db, params }) => {
  const b = await body(req), cost = Number(b.cost_per_unit);
  if (b.cost_per_unit === "" || !isCredits(cost) || cost < 0 || cost > 100_000) return fail("The price is 0 or more credits, with at most one decimal.");
  const data = must(await db.from("api_operations").update({ cost_per_unit: cost, enabled: !!b.enabled }).eq("key", params.key).select().maybeSingle());
  return data ? json(data) : fail("Not found.", 404);
});
