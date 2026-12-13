import { body } from "@/lib/account";
import { fail, json } from "@/lib/admin-api";
import { billingRoute, must } from "@/lib/billing/admin";
import { planRow } from "@/lib/billing/plan-input";

export const GET = billingRoute("billing.view", async ({ db }) => json(must(await db.from("plans").select("*").order("sort").order("price"))));

export const POST = billingRoute("billing.manage", async ({ req, db }) => {
  const p = planRow(await body(req));
  if ("error" in p) return fail(p.error!);
  return json(must(await db.from("plans").insert(p.row).select().single()), 201);
});
