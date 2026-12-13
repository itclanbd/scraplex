import { NextResponse } from "next/server";
import { body, handled, requireAccount } from "@/lib/account";
import { dbError, json } from "@/lib/admin-api";

export const PUT = handled(async (req: Request) => {
  const ctx = await requireAccount(); if (ctx instanceof NextResponse) return ctx;
  const full_name = String((await body(req)).full_name ?? "").trim().slice(0, 120);
  const { error } = await ctx.supabase.from("profiles").update({ full_name }).eq("id", ctx.userId);
  return error ? dbError(error) : json({ ok: true });
});
