import { NextResponse } from "next/server";
import { body, handled, isUuid, requireAccount } from "@/lib/account";
import { fail, json } from "@/lib/admin-api";
import { rpc } from "@/lib/billing/service";

/* POST: the customer says they've paid for a plan. Credits arrive when an admin confirms it. */
export const POST = handled(async (req: Request) => {
  const ctx = await requireAccount(); if (ctx instanceof NextResponse) return ctx;
  const b = await body(req);
  const reference = String(b.reference || "").trim(), note = String(b.note || "").trim().slice(0, 1000);
  if (!isUuid(String(b.plan_id))) return fail("Pick a plan.");
  if (reference.length < 3 || reference.length > 200) return fail("Enter the transaction reference from your payment.");
  const payment = await rpc("create_payment", { p_user: ctx.userId, p_plan: b.plan_id, p_reference: reference, p_note: note });
  return json(payment, 201);
});
