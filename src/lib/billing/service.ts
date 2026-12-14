import "server-only";
import { serviceClient } from "../supabase/admin";
import type { UsageStore } from "./run";

/* The only way the app changes money: the database functions, called with the secret key.
   Callers must have checked who the user is first. */

const MESSAGES: Record<string, [string, number]> = {
  insufficient_credits: ["Not enough credits.", 402],
  account_suspended: ["This account is suspended.", 403],
  operation_disabled: ["This operation is turned off at the moment.", 409],
  rate_limited: ["Too many requests. Wait a minute and try again.", 429],
  plan_unavailable: ["That plan is no longer available.", 409],
  too_many_pending: ["You already have 3 payments waiting for review. Cancel one first.", 409],
  payment_not_pending: ["That payment was already rejected or cancelled.", 409],
  another_active: ["This user has another active subscription. Cancel it first.", 409],
  reason_required: ["Give a reason (at least 3 characters).", 400],
  amount_required: ["Enter an amount other than zero.", 400],
  bad_days: ["Extend by 1 to 3660 days.", 400],
  bad_units: ["That request is too large.", 400],
  not_found: ["Not found.", 404],
};

export class BillingError extends Error {
  constructor(message: string, public status = 400) { super(message); this.name = "BillingError"; }
}

export function toBillingError(e: { message: string; code?: string }) {
  if (e.code === "23505" && /payments_reference_idx/.test(e.message)) return new BillingError("That transaction reference was already submitted.", 409);
  const known = MESSAGES[e.message];
  if (known) return new BillingError(...known);
  console.error("[billing]", e.code, e.message);
  return new BillingError("Something went wrong. Please try again.", 500);
}

/** The secret-key client, or a clear error when it isn't set up. */
export function billingDb() {
  const db = serviceClient();
  if (!db) throw new BillingError("Billing needs SUPABASE_SERVICE_ROLE_KEY on the server.", 503);
  return db;
}

export async function rpc<T = unknown>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await billingDb().rpc(fn, args);
  if (error) throw toBillingError(error);
  return data as T;
}

export const usageStore: UsageStore = {
  start: (p_user, p_operation, p_units, p_params, p_request_key) => rpc("start_usage", { p_user, p_operation, p_units, p_params, p_request_key }),
  finish: (p_usage, r) => rpc("finish_usage", { p_usage, p_ok: r.ok, p_result: r.result, p_http: r.http, p_error: r.error, p_ms: r.ms, p_records: r.records ?? null }),
};

/** Grants default registration bonus credits once for a newly registered customer. */
export async function grantSignupCredits(userId: string): Promise<void> {
  await rpc("grant_signup_credits", { p_user: userId }).catch(() => {});
}
