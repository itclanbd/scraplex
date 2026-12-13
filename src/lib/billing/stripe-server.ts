import "server-only";
import Stripe from "stripe";
import { serviceClient } from "../supabase/admin";
import { paidSession } from "./stripe";
import { billingDb, rpc, toBillingError } from "./service";

export interface StripeSettings { enabled: boolean; secret_key: string; webhook_secret: string }

export async function loadStripeSettings(): Promise<StripeSettings> {
  const { data, error } = await billingDb().from("stripe_settings").select("enabled, secret_key, webhook_secret").eq("id", 1).maybeSingle();
  if (error) throw toBillingError(error);
  return data || { enabled: false, secret_key: "", webhook_secret: "" };
}

export const stripeReady = (s: StripeSettings) => s.enabled && !!s.secret_key && !!s.webhook_secret;

/** Whether to offer card payment. Never throws: without it, customers pay the manual way. */
export async function cardPaymentsOn() {
  if (!serviceClient()) return false;
  try { return stripeReady(await loadStripeSettings()); } catch { return false; }
}

export const stripeClient = (secretKey: string) => new Stripe(secretKey);

/** Adds the credits for a paid checkout; safe to call any number of times. False when there's nothing to pay out. */
export async function fulfil(session: Stripe.Checkout.Session) {
  const args = paidSession(session);
  if (!args) return false;
  await rpc("record_stripe_payment", args);
  return true;
}

/** Called when the customer comes back from Stripe, in case the webhook hasn't arrived yet.
    Returns true when this user's checkout is paid and credited. */
export async function fulfilReturn(sessionId: string, userId: string) {
  if (!/^cs_[A-Za-z0-9_]{5,200}$/.test(sessionId)) return false;
  try {
    const s = await loadStripeSettings();
    if (!s.secret_key) return false;
    const session = await stripeClient(s.secret_key).checkout.sessions.retrieve(sessionId);
    return session.metadata?.user_id === userId && (await fulfil(session));
  } catch (e) {
    console.error("[stripe] return check failed:", e);
    return false; // the webhook retries on its own
  }
}
