import { NextResponse } from "next/server";
import { dbError, fail, json, requirePerm, requireUser } from "@/lib/admin-api";
import { can, normalizePermissions } from "@/lib/permissions";
import { grantProblem } from "@/lib/users-api";
import { slugify } from "@/lib/util";

/* GET: all roles (every CMS user can read them, to see what they may do). POST: create a role. */
export async function GET() {
  const ctx = await requireUser(); if (ctx instanceof NextResponse) return ctx;
  const { data, error } = await ctx.supabase.from("roles").select("*").order("sort").order("name");
  if (error) return dbError(error);
  const counts = new Map<string, number>();
  if (can(ctx.perms, "users.view")) {
    const { data: profiles } = await ctx.supabase.from("profiles").select("role");
    (profiles || []).forEach(p => counts.set(p.role, (counts.get(p.role) || 0) + 1));
  }
  return json((data || []).map(r => ({ ...r, user_count: counts.get(r.key) ?? 0 })));
}

export async function POST(req: Request) {
  const ctx = await requirePerm("roles.manage"); if (ctx instanceof NextResponse) return ctx;
  const body = await req.json().catch(() => ({}));
  const name = String(body.name || "").trim().slice(0, 60);
  if (!name) return fail("Give the role a name.");
  const key = slugify(String(body.key || name)).slice(0, 40);
  if (!key) return fail("Use letters or numbers in the role name.");
  const permissions = normalizePermissions(body.permissions);
  const p = grantProblem(ctx.perms, permissions, "create"); if (p) return fail(p, 403);
  const { data, error } = await ctx.supabase.from("roles").insert({
    key, name, description: String(body.description || "").slice(0, 300), permissions, sort: 50,
  }).select().single();
  if (error) return error.code === "23505" ? fail("A role with that name already exists.", 409) : dbError(error);
  return json(data, 201);
}
