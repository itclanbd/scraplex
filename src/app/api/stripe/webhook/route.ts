import { fail, json } from "@/lib/admin-api";
import { handled } from "@/lib/account";
import { fulfil, loadStripeSettings, stripeClient } from "@/lib/billing/stripe-server";

/* Stripe calls this after a checkout. The signature proves it is Stripe; a failure answers
   with an error so Stripe sends the event again later. */
export const POST = handled(async (req: Request) => {
  const s = await loadStripeSettings();
  // Switched-off card payments still settle: a checkout opened earlier may yet be paid.
  if (!s.secret_key || !s.webhook_secret) return fail("Stripe isn't set up.", 503);
  let event;
  try { event = stripeClient(s.secret_key).webhooks.constructEvent(await req.text(), req.headers.get("stripe-signature") || "", s.webhook_secret); }
  catch { return fail("Bad signature.", 400); }
  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") await fulfil(event.data.object);
  return json({ received: true });
});
