import { NextResponse } from "next/server";
import { dbError, json, requireEditor } from "@/lib/admin-api";

export async function GET() {
  const ctx = await requireEditor(); if (ctx instanceof NextResponse) return ctx;
  const { data, error } = await ctx.supabase.from("menus").select("*").order("key");
  return error ? dbError(error) : json(data);
}
