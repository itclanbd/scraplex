import { NextResponse } from "next/server";
import { body, handled, isUuid, requireAccount } from "@/lib/account";
import { fail, json } from "@/lib/admin-api";
import { checkoutParams } from "@/lib/billing/stripe";
import { loadStripeSettings, stripeClient, stripeReady } from "@/lib/billing/stripe-server";
import { billingDb, toBillingError } from "@/lib/billing/service";

/* POST {plan_id}: opens a Stripe checkout and answers with the address to send the customer to. */
export const POST = handled(async (req: Request) => {
  const ctx = await requireAccount(); if (ctx instanceof NextResponse) return ctx;
  const id = String((await body(req)).plan_id || "");
  if (!isUuid(id)) return fail("Pick a plan.");
  const settings = await loadStripeSettings();
  if (!stripeReady(settings)) return fail("Card payment isn't available at the moment.", 409);
  const { data: plan, error } = await billingDb().from("plans").select("*").eq("id", id).eq("active", true).maybeSingle();
  if (error) throw toBillingError(error);
  if (!plan || !(Number(plan.price) > 0)) return fail("That plan can't be bought by card.", 409);
  try {
    const session = await stripeClient(settings.secret_key).checkout.sessions.create(
      checkoutParams(plan, { id: ctx.userId, email: ctx.email }, new URL(req.url).origin));
    return json({ url: session.url }, 201);
  } catch (e) {
    console.error("[stripe] checkout failed:", e);
    return fail("Stripe couldn't start the payment. Please try again.", 502);
  }
});
