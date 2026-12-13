import { body, isUuid } from "@/lib/account";
import { fail, json } from "@/lib/admin-api";
import { billingRoute } from "@/lib/billing/admin";
import { rpc } from "@/lib/billing/service";

/* POST {plan_id, grant, request_key}: start or renew a plan for someone. */
export const POST = billingRoute("billing.manage", async ({ req, params, ctx }) => {
  const b = await body(req), key = String(b.request_key || "");
  if (!isUuid(params.id) || !isUuid(String(b.plan_id))) return fail("Pick a plan.");
  if (key.length < 8 || key.length > 100) return fail("Reload the page and try again.");
  const id = await rpc("admin_subscribe", { p_user: params.id, p_plan: b.plan_id, p_grant: !!b.grant, p_actor: ctx.userId, p_request_key: key });
  return json({ id }, 201);
});
