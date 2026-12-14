import { body } from "@/lib/account";
import { fail, json, purgeSite } from "@/lib/admin-api";
import { billingRoute } from "@/lib/billing/admin";
import { rpc } from "@/lib/billing/service";
import { isCredits } from "@/lib/billing/types";

export const PUT = billingRoute("billing.manage", async ({ req, params }) => {
  const b = await body(req);
  const blank = b.cost_per_record === null || b.cost_per_record === undefined || b.cost_per_record === "";
  const cost = blank ? null : Number(b.cost_per_record);
  if (cost !== null && (!isCredits(cost) || cost < 0 || cost > 100_000)) {
    return fail("The rate is 0 or more credits per record, with up to three decimals (or blank for the default).");
  }
  const unit = typeof b.unit === "string" ? b.unit.trim().slice(0, 40) : null;
  const sc = await rpc("set_scraper_costing", {
    p_slug: params.slug,
    p_cost_per_record: cost,
    p_unit: unit || null,
  });
  purgeSite();
  return json(sc);
});
