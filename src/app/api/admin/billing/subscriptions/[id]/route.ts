import { body, isUuid } from "@/lib/account";
import { fail, json } from "@/lib/admin-api";
import { billingRoute, must } from "@/lib/billing/admin";
import { rpc } from "@/lib/billing/service";

/* PUT {action: "extend", days} or {action: "cancel"}. */
export const PUT = billingRoute("billing.manage", async ({ req, db, params }) => {
  const b = await body(req);
  if (!isUuid(params.id)) return fail("Not found.", 404);
  if (b.action === "extend") return json(await rpc("extend_subscription", { p_subscription: params.id, p_days: Math.trunc(Number(b.days)) || 0 }));
  if (b.action === "cancel") {
    const data = must(await db.from("subscriptions").update({ status: "cancelled", cancelled_at: new Date().toISOString() })
      .eq("id", params.id).eq("status", "active").select().maybeSingle());
    return data ? json(data) : fail("That subscription isn't active.", 409);
  }
  return fail("Unknown action.");
});
