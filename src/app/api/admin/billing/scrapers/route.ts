import { body } from "@/lib/account";
import { fail, json, purgeSite } from "@/lib/admin-api";
import { billingRoute, must } from "@/lib/billing/admin";
import { rpc } from "@/lib/billing/service";
import { isCredits } from "@/lib/billing/types";

export const GET = billingRoute("billing.view", async ({ db }) => {
  const [settings, scrapers] = await Promise.all([
    db.from("billing_settings").select("default_cost_per_record").eq("id", 1).maybeSingle(),
    db.from("scrapers").select("slug, name, short_name, unit, run_on_platform, cost_per_record, price, status").order("sort").order("name"),
  ]);
  const def = Number(must(settings)?.default_cost_per_record ?? 0.1);
  const rows = (must(scrapers) || []).map((s: any) => {
    const cpr = s.cost_per_record == null ? null : Number(s.cost_per_record);
    return {
      slug: s.slug,
      name: s.name,
      short_name: s.short_name,
      unit: s.unit,
      run_on_platform: !!s.run_on_platform,
      cost_per_record: cpr,
      effective_cost_per_record: cpr ?? def,
      status: s.status,
    };
  });
  return json({ default_cost_per_record: def, scrapers: rows });
});

export const PUT = billingRoute("billing.manage", async ({ req }) => {
  const b = await body(req);
  const cost = Number(b.default_cost_per_record);
  if (b.default_cost_per_record === "" || !isCredits(cost) || cost < 0 || cost > 100_000) {
    return fail("The default rate is 0 or more credits, with up to three decimals.");
  }
  const updated = await rpc<number>("set_default_cost_per_record", { p_cost: cost });
  purgeSite();
  return json({ default_cost_per_record: Number(updated) });
});
