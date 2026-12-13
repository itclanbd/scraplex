import assert from "node:assert/strict";
import { test } from "node:test";
import { checkoutParams, paidSession, toMinor } from "../src/lib/billing/stripe";

const plan = { id: "p1", name: "Starter", price: 9, currency: "USD", credits: 1000, billing_interval: "month" as const };

test("amounts are sent in the currency's smallest unit", () => {
  assert.equal(toMinor(9, "USD"), 900);
  assert.equal(toMinor(19.99, "usd"), 1999);
  assert.equal(toMinor(500, "JPY"), 500);
});

test("a checkout charges the plan's price and remembers what was bought", () => {
  const p = checkoutParams(plan, { id: "u1", email: "a@b.test" }, "https://x.test");
  assert.equal(p.mode, "payment");
  assert.equal(p.line_items![0].price_data!.unit_amount, 900);
  assert.equal(p.line_items![0].price_data!.currency, "usd");
  assert.equal(p.customer_email, "a@b.test");
  assert.deepEqual(p.metadata, { user_id: "u1", plan_id: "p1", plan_name: "Starter", credits: "1000", billing_interval: "month" });
  assert.equal(p.success_url, "https://x.test/account?session_id={CHECKOUT_SESSION_ID}");
  assert.equal(p.cancel_url, "https://x.test/account/plans");
});

test("only a paid session of ours is turned into a payment", () => {
  const s = { id: "cs_1", payment_status: "paid", amount_total: 900, currency: "usd",
    metadata: { user_id: "u1", plan_id: "p1", plan_name: "Starter", credits: "1000", billing_interval: "month" } };
  assert.deepEqual(paidSession(s), { p_session: "cs_1", p_user: "u1", p_plan: "p1", p_name: "Starter", p_credits: 1000, p_interval: "month", p_amount: 9, p_currency: "USD" });
  assert.equal(paidSession({ ...s, payment_status: "unpaid" }), null);
  assert.equal(paidSession({ ...s, metadata: {} }), null);
  assert.equal(paidSession({ ...s, amount_total: null }), null);
});
