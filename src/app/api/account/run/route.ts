import { NextResponse } from "next/server";
import { body, handled, requireAccount } from "@/lib/account";
import { json } from "@/lib/admin-api";
import { runOperation } from "@/lib/billing/run";
import { grantSignupCredits, usageStore } from "@/lib/billing/service";
import { customerClient } from "@/lib/scraplex-api/accounts";

// Category scrapes can take minutes. Keep this under the 15 minutes after which a call counts as lost.
export const maxDuration = 300;

/* POST /api/account/run {operation, input, request_key}: spend credits on one API call. */
export const POST = handled(async (req: Request) => {
  const ctx = await requireAccount(); if (ctx instanceof NextResponse) return ctx;
  await grantSignupCredits(ctx.userId);
  const b = await body(req);
  const input = b.input && typeof b.input === "object" ? (b.input as Record<string, unknown>) : {};
  const r = await runOperation(
    { store: usageStore, call: async (op, payload) => (await customerClient(op.api, ctx.userId, ctx.email)).post(op.path, payload, op.timeoutMs) },
    ctx.userId, String(b.operation || ""), input, String(b.request_key || ""),
  );
  return json({ error: r.error, balance: r.balance, usage: r.usage }, r.status);
});
