import { NextResponse } from "next/server";
import { handled, requireAccount } from "@/lib/account";
import { dbError, fail, json } from "@/lib/admin-api";
import { billingDb } from "@/lib/billing/service";

/* DELETE: cancel the current subscription. Credits stay. */
export const DELETE = handled(async () => {
  const ctx = await requireAccount(); if (ctx instanceof NextResponse) return ctx;
  const { data, error } = await billingDb().from("subscriptions").update({ status: "cancelled", cancelled_at: new Date().toISOString() })
    .eq("user_id", ctx.userId).eq("status", "active").select("id");
  if (error) return dbError(error);
  return data.length ? json({ ok: true }) : fail("You don't have an active subscription.", 409);
});
