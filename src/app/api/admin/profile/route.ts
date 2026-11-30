import { NextResponse } from "next/server";
import { dbError, json, requireUser } from "@/lib/admin-api";

export async function GET() {
  const ctx = await requireUser(); if (ctx instanceof NextResponse) return ctx;
  const [{ data, error }, { data: u }] = await Promise.all([
    ctx.supabase.from("profiles").select("*").eq("id", ctx.userId).single(),
    ctx.supabase.auth.getUser(),
  ]);
  if (error) return dbError(error);
  const { data: role } = await ctx.supabase.from("roles").select("name").eq("key", ctx.role).maybeSingle();
  return json({
    ...data, email: u.user?.email || data.email, pending_email: u.user?.new_email || "", last_sign_in_at: u.user?.last_sign_in_at || null,
    role_name: role?.name || ctx.role, permissions: ctx.perms,
  });
}

export async function PUT(req: Request) {
  const ctx = await requireUser(); if (ctx instanceof NextResponse) return ctx;
  const body = await req.json().catch(() => ({}));
  const row = { full_name: String(body.full_name ?? "").trim().slice(0, 120), avatar_url: String(body.avatar_url ?? "").slice(0, 1000) };
  const { data, error } = await ctx.supabase.from("profiles").update(row).eq("id", ctx.userId).select().single();
  return error ? dbError(error) : json(data);
}
