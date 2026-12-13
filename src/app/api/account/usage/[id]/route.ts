import { NextResponse } from "next/server";
import { handled, isUuid, requireAccount } from "@/lib/account";
import { dbError, fail, json } from "@/lib/admin-api";

/* GET: one of your past calls with its results. */
export const GET = handled(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const ctx = await requireAccount(); if (ctx instanceof NextResponse) return ctx;
  const id = (await params).id;
  if (!isUuid(id)) return fail("Not found.", 404);
  const { data, error } = await ctx.supabase.from("usage_logs").select("*").eq("id", id).eq("user_id", ctx.userId).maybeSingle();
  if (error) return dbError(error);
  return data ? json(data) : fail("Not found.", 404);
});
