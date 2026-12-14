import { body, isUuid } from "@/lib/account";
import { fail, json } from "@/lib/admin-api";
import { billingRoute } from "@/lib/billing/admin";
import { rpc } from "@/lib/billing/service";
import { isCredits } from "@/lib/billing/types";

/* POST {amount, reason, request_key}: add (positive) or remove (negative) credits. */
export const POST = billingRoute("billing.manage", async ({ req, params, ctx }) => {
  const b = await body(req), amount = Number(b.amount), key = String(b.request_key || "");
  if (!isUuid(params.id)) return fail("Not found.", 404);
  if (!isCredits(amount) || !amount || Math.abs(amount) > 100_000_000) return fail("Enter a number of credits, with up to three decimals.");
  if (key.length < 8 || key.length > 100) return fail("Reload the page and try again.");
  const balance = await rpc("adjust_credits", { p_user: params.id, p_amount: amount, p_reason: String(b.reason || "").slice(0, 500), p_actor: ctx.userId, p_request_key: key });
  return json({ balance });
});
