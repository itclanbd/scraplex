import { NextResponse } from "next/server";
import { handled, isUuid, requireAccount } from "@/lib/account";
import { dbError, fail, json } from "@/lib/admin-api";
import { billingDb } from "@/lib/billing/service";

/* DELETE: withdraw a payment that hasn't been reviewed. */
export const DELETE = handled(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const ctx = await requireAccount(); if (ctx instanceof NextResponse) return ctx;
  const id = (await params).id;
  if (!isUuid(id)) return fail("Not found.", 404);
  const { data, error } = await billingDb().from("payments").update({ status: "cancelled" })
    .eq("id", id).eq("user_id", ctx.userId).eq("status", "pending").select("id").maybeSingle();
  if (error) return dbError(error);
  return data ? json({ ok: true }) : fail("That payment has already been reviewed.", 409);
});
