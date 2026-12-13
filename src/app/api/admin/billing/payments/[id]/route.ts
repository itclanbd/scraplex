import { body, isUuid } from "@/lib/account";
import { fail, json } from "@/lib/admin-api";
import { billingRoute, must } from "@/lib/billing/admin";
import { rpc } from "@/lib/billing/service";

/* PUT {action: "confirm" | "reject", note}. Confirming adds the credits, once. */
export const PUT = billingRoute("billing.manage", async ({ req, db, params, ctx }) => {
  const b = await body(req), note = String(b.note || "").trim().slice(0, 500);
  if (!isUuid(params.id)) return fail("Not found.", 404);
  if (b.action === "confirm") return json(await rpc("confirm_payment", { p_payment: params.id, p_actor: ctx.userId }));
  if (b.action === "reject") {
    const data = must(await db.from("payments").update({ status: "rejected", review_note: note, reviewed_by: ctx.userId, reviewed_at: new Date().toISOString() })
      .eq("id", params.id).eq("status", "pending").select().maybeSingle());
    return data ? json(data) : fail("That payment has already been reviewed.", 409);
  }
  return fail("Unknown action.");
});
