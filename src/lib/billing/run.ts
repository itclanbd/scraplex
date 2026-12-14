/* One paid API call: take the credits, call the API, then keep or return them.
   Storage and the API call are passed in, so the flow can be tested on its own. */
import { operationByKey, type Operation } from "../scraplex-api/operations";
import { ApiError } from "../scraplex-api/client";
import { countRecords } from "../scraplex-api/records";
import type { Usage } from "./types";

export interface UsageStore {
  start(userId: string, operation: string, units: number, params: object, requestKey: string): Promise<{ replayed: boolean; balance: number; usage: Usage }>;
  finish(usageId: string, r: { ok: boolean; result: unknown; http: number | null; error: string; ms: number; records?: number }): Promise<{ balance: number; usage: Usage }>;
}
export interface RunDeps {
  store: UsageStore;
  call(op: Operation, body: Record<string, string | number>): Promise<unknown>;
}
export type RunResult = { status: number; error?: string; balance?: number; usage?: Usage };

/** Why an answer that arrived fine still isn't worth charging for, or "". */
function emptyReason(result: unknown): string {
  const r = result as { success?: boolean; message?: unknown; error?: unknown; items?: unknown } | null;
  if (!r || typeof r !== "object") return "No results were returned.";
  if (Array.isArray(r) && !r.length) return "No results were found for that search.";
  if (r.success === false) return String(r.message || r.error || "The API couldn't complete the request.");
  if (Array.isArray(r.items) && !r.items.length) return "No results were found for that search.";
  return "";
}

export async function runOperation(deps: RunDeps, userId: string, key: string, input: Record<string, unknown>, requestKey: string): Promise<RunResult> {
  const op = operationByKey(key);
  if (!op) return { status: 400, error: "Unknown operation." };
  if (requestKey.length < 8 || requestKey.length > 100) return { status: 400, error: "Reload the page and try again." };
  const parsed = op.parse(input);
  if ("error" in parsed) return { status: 400, error: parsed.error };

  const begun = await deps.store.start(userId, key, parsed.units, parsed.body, requestKey);
  if (begun.replayed) {
    const u = begun.usage;
    if (u.status === "success") return { status: 200, balance: begun.balance, usage: u };
    return { status: 409, balance: begun.balance, usage: u, error: u.status === "pending" ? "That request is still running. Check History in a minute." : u.error };
  }

  const t0 = Date.now();
  let result: unknown = null, error = "", http: number | null = 200;
  try {
    result = await deps.call(op, parsed.body);
    error = emptyReason(result);
  } catch (e) {
    if (e instanceof ApiError) { http = e.status ?? null; error = e.message; }
    else { http = null; error = "The request failed unexpectedly."; console.error("[api] call failed:", e); }
  }
  const records = error ? 0 : countRecords(result);
  const done = await deps.store.finish(begun.usage.id, { ok: !error, result: error ? null : result, http, error, ms: Date.now() - t0, records });
  return error ? { status: 502, error, balance: done.balance, usage: done.usage } : { status: 200, balance: done.balance, usage: done.usage };
}
