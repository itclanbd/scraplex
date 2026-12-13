import { NextResponse } from "next/server";
import { dbError, fail, json, requirePerm } from "@/lib/admin-api";
import { serviceClient } from "@/lib/supabase/admin";
import { grantProblem, otherActiveAdmins, roleByKey } from "@/lib/users-api";

type P = { params: Promise<{ id: string }> };
const FOREVER = "876000h"; // about 100 years

/* PUT: change name, role, active or password. DELETE: remove the account. */
async function load(id: string) {
  const admin = serviceClient();
  if (!admin) return { error: fail("Managing users needs SUPABASE_SERVICE_ROLE_KEY on the server.", 503) };
  const { data: target } = await admin.from("profiles").select("id, email, role, active").eq("id", id).maybeSingle();
  if (!target) return { error: fail("User not found.", 404) };
  const current = await roleByKey(admin, target.role);
  return { admin, target, current };
}

export async function PUT(req: Request, { params }: P) {
  const ctx = await requirePerm("users.manage"); if (ctx instanceof NextResponse) return ctx;
  const id = (await params).id;
  const l = await load(id); if ("error" in l) return l.error;
  const { admin, target, current } = l;
  const body = await req.json().catch(() => ({}));
  const self = id === ctx.userId;

  const touchesAccess = ("role" in body && body.role !== target.role) || ("active" in body && !!body.active !== target.active);
  if (self && touchesAccess) return fail("You can't change your own role or disable yourself. Ask another admin.");
  if (!self) { const p = grantProblem(ctx.perms, current?.permissions || [], "change someone with"); if (p) return fail(p, 403); }

  const update: Record<string, unknown> = {};
  if ("full_name" in body) update.full_name = String(body.full_name || "").trim().slice(0, 120);
  if ("role" in body && body.role !== target.role) {
    const next = await roleByKey(admin, String(body.role));
    const p = grantProblem(ctx.perms, next?.permissions); if (p) return fail(p, 403);
    update.role = next!.key;
  }
  if ("active" in body) update.active = !!body.active;

  // Never leave the site without an active administrator.
  const wasAdmin = !!current?.permissions.includes("*") && target.active;
  const losesAdmin = wasAdmin && (update.active === false || (update.role && !(await roleByKey(admin, String(update.role)))?.permissions.includes("*")));
  if (losesAdmin && (await otherActiveAdmins(admin, id)) === 0) return fail("This is the last active administrator. Make someone else an administrator first.");

  if ("password" in body && body.password) {
    const pw = String(body.password);
    if (pw.length < 10) return fail("The password needs at least 10 characters.");
    const { error } = await admin.auth.admin.updateUserById(id, { password: pw });
    if (error) return fail(error.message);
  }
  if ("active" in update && update.active !== target.active) {
    // Disabled accounts can't sign in at all; their current session stops working at once because their permissions become empty.
    const { error } = await admin.auth.admin.updateUserById(id, { ban_duration: update.active ? "none" : FOREVER });
    if (error) return fail(error.message);
  }
  if (Object.keys(update).length) {
    const { error } = await admin.from("profiles").update(update).eq("id", id);
    if (error) return dbError(error);
  }
  return json({ ok: true });
}

export async function DELETE(_req: Request, { params }: P) {
  const ctx = await requirePerm("users.manage"); if (ctx instanceof NextResponse) return ctx;
  const id = (await params).id;
  if (id === ctx.userId) return fail("You can't delete your own account.");
  const l = await load(id); if ("error" in l) return l.error;
  const { admin, target, current } = l;
  const p = grantProblem(ctx.perms, current?.permissions || [], "remove someone with"); if (p) return fail(p, 403);
  if (current?.permissions.includes("*") && target.active && (await otherActiveAdmins(admin, id)) === 0) {
    return fail("This is the last active administrator and can't be removed.");
  }
  // Credit history is kept for audit, so an account that has any can only be disabled.
  const history = await Promise.all(["credit_transactions", "payments", "usage_logs", "subscriptions"].map(t =>
    admin.from(t).select("user_id", { count: "exact", head: true }).eq("user_id", id)));
  if (history.some(h => h.count)) return fail("This person has credit history, so the account can't be removed. Disable it instead.", 409);
  const { error } = await admin.auth.admin.deleteUser(id);
  if (error) return fail(error.message);
  return json({ ok: true });
}
