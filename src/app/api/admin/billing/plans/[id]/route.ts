import { body } from "@/lib/account";
import { fail, json } from "@/lib/admin-api";
import { billingRoute, must } from "@/lib/billing/admin";
import { planRow } from "@/lib/billing/plan-input";

export const PUT = billingRoute("billing.manage", async ({ req, db, params }) => {
  const p = planRow(await body(req));
  if ("error" in p) return fail(p.error!);
  const data = must(await db.from("plans").update(p.row).eq("id", params.id).select().maybeSingle());
  return data ? json(data) : fail("Not found.", 404);
});

export const DELETE = billingRoute("billing.manage", async ({ db, params }) => {
  const { error } = await db.from("plans").delete().eq("id", params.id);
  if (error?.code === "23503") return fail("Someone has bought this plan, so it can't be deleted. Turn off 'On sale' instead.", 409);
  must({ data: null, error });
  return json({ ok: true });
});
