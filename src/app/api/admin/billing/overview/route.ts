import { body } from "@/lib/account";
import { fail, json, purgeSite } from "@/lib/admin-api";
import { billingRoute, must } from "@/lib/billing/admin";
import { rpc } from "@/lib/billing/service";
import { isCredits, roundCredits } from "@/lib/billing/types";

/* GET: headline numbers, signup credits and payment instructions. PUT: change instructions or signup credits. */
export const GET = billingRoute("billing.view", async ({ db }) => {
  const [stats, settings] = await Promise.all([
    rpc<object>("billing_stats"),
    db.from("billing_settings").select("payment_instructions, signup_credits").eq("id", 1).maybeSingle(),
  ]);
  const s = must(settings);
  return json({
    ...stats,
    payment_instructions: s?.payment_instructions || "",
    signup_credits: Number(s?.signup_credits ?? 10),
  });
});

export const PUT = billingRoute("billing.manage", async ({ req, db }) => {
  const b = await body(req);
  const patch: Record<string, unknown> = { id: 1 };
  if ("payment_instructions" in b) {
    patch.payment_instructions = String(b.payment_instructions || "").slice(0, 2000);
  }
  if ("signup_credits" in b) {
    const n = Number(b.signup_credits);
    if (b.signup_credits === "" || !isCredits(n) || n < 0 || n > 1_000_000) {
      return fail("Registration credits must be 0 or more, with up to three decimals.");
    }
    patch.signup_credits = roundCredits(n);
  }
  must(await db.from("billing_settings").upsert(patch));
  if ("signup_credits" in patch) purgeSite();
  return json({ ok: true });
});
