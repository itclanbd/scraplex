/* What is sent to Stripe Checkout and what is read back. No keys or network here, so it can be tested. */
import type Stripe from "stripe";
import type { Plan } from "./types";

/* Currencies Stripe counts in whole units; all others are sent in hundredths. */
const WHOLE = new Set(["BIF", "CLP", "DJF", "GNF", "JPY", "KMF", "KRW", "MGA", "PYG", "RWF", "UGX", "VND", "VUV", "XAF", "XOF", "XPF"]);
const factor = (currency: string) => (WHOLE.has(currency.toUpperCase()) ? 1 : 100);
export const toMinor = (amount: number, currency: string) => Math.round(Number(amount) * factor(currency));

type Bought = Pick<Plan, "id" | "name" | "price" | "currency" | "credits" | "billing_interval">;

/** One payment for one period. The plan is copied into metadata, so later plan edits don't change it. */
export function checkoutParams(plan: Bought, user: { id: string; email: string }, base: string): Stripe.Checkout.SessionCreateParams {
  return {
    mode: "payment",
    line_items: [{
      quantity: 1,
      price_data: {
        currency: plan.currency.toLowerCase(), unit_amount: toMinor(plan.price, plan.currency),
        product_data: { name: `${plan.name} plan: ${Number(plan.credits).toLocaleString("en")} credits, one ${plan.billing_interval}` },
      },
    }],
    customer_email: user.email || undefined,
    metadata: { user_id: user.id, plan_id: plan.id, plan_name: plan.name, credits: String(plan.credits), billing_interval: plan.billing_interval },
    success_url: `${base}/account?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${base}/account/plans`,
  };
}

/** The arguments for record_stripe_payment, or null when the session isn't a paid plan purchase of ours. */
export function paidSession(s: { id: string; payment_status: string; amount_total: number | null; currency: string | null; metadata: Record<string, string> | null }) {
  const m = s.metadata || {};
  if (s.payment_status !== "paid" || s.amount_total == null || !s.currency || !m.user_id || !m.plan_id || !(Number(m.credits) > 0)) return null;
  return {
    p_session: s.id, p_user: m.user_id, p_plan: m.plan_id, p_name: m.plan_name, p_credits: Number(m.credits),
    p_interval: m.billing_interval, p_amount: s.amount_total / factor(s.currency), p_currency: s.currency.toUpperCase(),
  };
}
