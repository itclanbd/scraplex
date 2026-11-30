import { NextResponse } from "next/server";
import { dbError, fail, json, requirePerm } from "@/lib/admin-api";
import { normalizePermissions } from "@/lib/permissions";
import { grantProblem, roleByKey } from "@/lib/users-api";

type P = { params: Promise<{ key: string }> };

/* PUT: rename a role or change its permissions. DELETE: remove an unused custom role. */
export async function PUT(req: Request, { params }: P) {
  const ctx = await requirePerm("roles.manage"); if (ctx instanceof NextResponse) return ctx;
  const key = (await params).key;
  const role = await roleByKey(ctx.supabase, key);
  if (!role) return fail("Role not found.", 404);
  const p0 = grantProblem(ctx.perms, role.permissions, "edit"); if (p0) return fail(p0, 403);
  const body = await req.json().catch(() => ({}));
  const update: Record<string, unknown> = {};
  if ("name" in body) { const n = String(body.name || "").trim().slice(0, 60); if (!n) return fail("Give the role a name."); update.name = n; }
  if ("description" in body) update.description = String(body.description || "").slice(0, 300);
  if ("permissions" in body) {
    if (role.permissions.includes("*")) return fail("The Administrator role always has every permission.");
    if (key === "none") return fail("The No access role can't be given permissions. Assign a different role instead.");
    const perms = normalizePermissions(body.permissions);
    const p = grantProblem(ctx.perms, perms, "give a role"); if (p) return fail(p, 403);
    if (ctx.role === key && !perms.includes("roles.manage") && !ctx.perms.includes("*")) return fail("That would remove your own access to roles. Ask another admin to do it.");
    update.permissions = perms;
  }
  const { data, error } = await ctx.supabase.from("roles").update(update).eq("key", key).select().maybeSingle();
  if (error) return dbError(error);
  return json(data);
}

export async function DELETE(_req: Request, { params }: P) {
  const ctx = await requirePerm("roles.manage"); if (ctx instanceof NextResponse) return ctx;
  const key = (await params).key;
  const role = await roleByKey(ctx.supabase, key);
  if (!role) return fail("Role not found.", 404);
  if (role.is_system) return fail(`${role.name} is a built-in role and can't be deleted.`);
  const p = grantProblem(ctx.perms, role.permissions, "delete"); if (p) return fail(p, 403);
  const { count } = await ctx.supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", key);
  if (count) return fail(`${count} user${count === 1 ? " has" : "s have"} this role. Give them another role first.`);
  const { error } = await ctx.supabase.from("roles").delete().eq("key", key);
  if (error) return error.code === "23503" ? fail("Some users still have this role. Give them another role first.") : dbError(error);
  return json({ ok: true });
}
