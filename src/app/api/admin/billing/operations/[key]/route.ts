import { body } from "@/lib/account";
import { fail, json, purgeSite } from "@/lib/admin-api";
import { billingRoute, must } from "@/lib/billing/admin";
import { isCredits } from "@/lib/billing/types";

export const PUT = billingRoute("billing.manage", async ({ req, db, params }) => {
  const b = await body(req), cost = Number(b.cost_per_unit);
  if (b.cost_per_unit === "" || !isCredits(cost) || cost < 0 || cost > 100_000) return fail("The price is 0 or more credits, with up to three decimals.");
  const patch: Record<string, unknown> = { cost_per_unit: cost, enabled: !!b.enabled };
  if (b.records_per_unit !== undefined) {
    const rpu = Math.trunc(Number(b.records_per_unit));
    if (!Number.isInteger(rpu) || rpu < 1 || rpu > 10_000) return fail("Records per unit must be between 1 and 10,000.");
    patch.records_per_unit = rpu;
  }
  if (b.record_based !== undefined) patch.record_based = !!b.record_based;
  const data = must(await db.from("api_operations").update(patch).eq("key", params.key).select().maybeSingle());
  if (data) purgeSite();
  return data ? json(data) : fail("Not found.", 404);
});
