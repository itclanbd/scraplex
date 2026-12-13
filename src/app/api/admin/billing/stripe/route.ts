import { body } from "@/lib/account";
import { fail, json } from "@/lib/admin-api";
import { billingRoute, must } from "@/lib/billing/admin";
import { loadStripeSettings, stripeClient, stripeReady, type StripeSettings } from "@/lib/billing/stripe-server";
import { isAdminPerms } from "@/lib/permissions";

/* Stripe keys. They decide where the money goes, so only administrators may see or change this.
   The keys are write-only: they are never sent back to the browser. */
const ADMINS = "Only administrators can manage Stripe.";
const forBrowser = (s: StripeSettings) => ({
  enabled: s.enabled, ready: stripeReady(s), has_secret_key: !!s.secret_key, has_webhook_secret: !!s.webhook_secret,
  mode: !s.secret_key ? "" : /^(sk|rk)_live_/.test(s.secret_key) ? "live" : "test",
});

export const GET = billingRoute("billing.manage", async ({ ctx }) =>
  isAdminPerms(ctx.perms) ? json(forBrowser(await loadStripeSettings())) : fail(ADMINS, 403));

export const PUT = billingRoute("billing.manage", async ({ req, db, ctx }) => {
  if (!isAdminPerms(ctx.perms)) return fail(ADMINS, 403);
  const b = await body(req);
  const next = { ...(await loadStripeSettings()) };
  // A blank field keeps the saved key.
  const key = String(b.secret_key || "").trim(), hook = String(b.webhook_secret || "").trim();
  if (b.clear === true) Object.assign(next, { secret_key: "", webhook_secret: "" });
  if (key) {
    if (!/^(sk|rk)_(test|live)_[A-Za-z0-9]{8,}$/.test(key)) return fail("The secret key starts with sk_live_ or sk_test_. (The publishable pk_ key isn't needed.)");
    next.secret_key = key;
  }
  if (hook) {
    if (!/^whsec_[A-Za-z0-9]{8,}$/.test(hook)) return fail("The webhook signing secret starts with whsec_.");
    next.webhook_secret = hook;
  }
  next.enabled = !!b.enabled && b.clear !== true;
  if (next.enabled) {
    if (!next.secret_key || !next.webhook_secret) return fail("Add both the secret key and the webhook signing secret before turning card payments on.");
    try { await stripeClient(next.secret_key).checkout.sessions.list({ limit: 1 }); }
    catch { return fail("Stripe didn't accept that secret key."); }
  }
  must(await db.from("stripe_settings").upsert({ id: 1, ...next }));
  return json(forBrowser(next));
});
