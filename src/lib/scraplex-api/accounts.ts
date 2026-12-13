import "server-only";
import { randomBytes } from "node:crypto";
import { billingDb, toBillingError } from "../billing/service";
import { apiConfig } from "./config";
import { signInCustomer } from "./customer";
import type { ApiName } from "./operations";

/** The customer's API password: random, made once, known only to the server. */
async function passwordFor(userId: string) {
  const table = () => billingDb().from("api_accounts");
  const made = await table().upsert({ user_id: userId, password: randomBytes(24).toString("base64url") }, { onConflict: "user_id", ignoreDuplicates: true });
  if (made.error) throw toBillingError(made.error);
  const { data, error } = await table().select("password").eq("user_id", userId).single();
  if (error) throw toBillingError(error);
  return data.password as string;
}

/** The client that makes this customer's calls, creating their account on that API if needed. */
export async function customerClient(api: ApiName, userId: string, email: string) {
  return signInCustomer({ baseUrl: apiConfig()[api], password: await passwordFor(userId) }, userId, email);
}

/** Creates the customer's account on both APIs. Never throws: a failure is retried at their first lookup. */
export async function createApiAccounts(userId: string, email: string) {
  const results = await Promise.allSettled((["product", "seller"] as const).map(api => customerClient(api, userId, email)));
  for (const r of results) if (r.status === "rejected") console.error("[api] account setup failed:", r.reason);
}
