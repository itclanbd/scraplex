import { NextResponse } from "next/server";
import { dbError, json, requireEditor } from "@/lib/admin-api";

export async function GET(req: Request) {
  const ctx = await requireEditor(); if (ctx instanceof NextResponse) return ctx;
  const status = new URL(req.url).searchParams.get("status");
  let q = ctx.supabase.from("leads").select("*").order("created_at", { ascending: false }).limit(500);
  if (status && status !== "all") q = q.eq("status", status);
  const { data, error } = await q;
  return error ? dbError(error) : json(data);
}
