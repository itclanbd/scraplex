import { NextResponse } from "next/server";
import { dbError, fail, json, requirePerm } from "@/lib/admin-api";
import { hasServiceKey, serviceClient } from "@/lib/supabase/admin";
import { grantProblem, roleByKey } from "@/lib/users-api";

const isEmail = (s: string) => /^[^@\s<>,;"]+@[^@\s<>,;"]+\.[^@\s<>,;"]+$/.test(s);

/* GET: everyone with a CMS account. POST: add a user with a password and role. */
export async function GET() {
  const ctx = await requirePerm("users.view"); if (ctx instanceof NextResponse) return ctx;
  const { data, error } = await ctx.supabase.from("profiles").select("id, email, full_name, avatar_url, role, active, created_at").or("is_customer.eq.false,role.neq.none").order("created_at");
  if (error) return dbError(error);
  // Sign-in details live in Supabase Auth, readable only with the secret key.
  const auth = new Map<string, { last_sign_in_at: string | null }>();
  const admin = serviceClient();
  if (admin) {
    for (let page = 1; page < 50; page++) {
      const { data: list, error: e } = await admin.auth.admin.listUsers({ page, perPage: 200 });
      if (e) break;
      list.users.forEach(u => auth.set(u.id, { last_sign_in_at: u.last_sign_in_at || null }));
      if (list.users.length < 200) break;
    }
  }
  return json({
    server_ready: hasServiceKey,
    me: ctx.userId,
    users: (data || []).map(p => ({ ...p, last_sign_in_at: auth.get(p.id)?.last_sign_in_at ?? null })),
  });
}

export async function POST(req: Request) {
  const ctx = await requirePerm("users.manage"); if (ctx instanceof NextResponse) return ctx;
  const admin = serviceClient();
  if (!admin) return fail("Adding users needs SUPABASE_SERVICE_ROLE_KEY on the server.", 503);
  const body = await req.json().catch(() => ({}));
  const email = String(body.email || "").trim().toLowerCase();
  const full_name = String(body.full_name || "").trim().slice(0, 120);
  const password = String(body.password || "");
  const roleKey = String(body.role || "");
  if (!isEmail(email)) return fail("Enter a valid email address.");
  if (password.length < 10) return fail("The password needs at least 10 characters.");
  const role = await roleByKey(admin, roleKey);
  const problem = grantProblem(ctx.perms, role?.permissions); if (problem) return fail(problem, 403);

  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name } });
  let id = data.user?.id;
  if (error) {
    if (!/already been registered|already exists/i.test(error.message)) return fail(error.message);
    // Someone who signed up as a customer can be made staff. The password typed here replaces theirs,
    // so whoever registered the address can't keep using it with staff access.
    const { data: found } = await admin.from("profiles").select("id, active").eq("email", email).eq("is_customer", true).eq("role", "none").maybeSingle();
    if (!found || !found.active) return fail("A user with that email already exists.", 409);
    if (!role!.permissions.length) return fail("That email has a customer account. Pick a role with access to make them staff.", 409);
    const { error: e1 } = await admin.auth.admin.updateUserById(found.id, { password, email_confirm: true });
    if (e1) return fail(e1.message);
    id = found.id;
  }
  // The signup trigger made the profile as a customer with no access; set the chosen role.
  const { error: e2 } = await admin.from("profiles").upsert({ id: id!, email, full_name, role: roleKey, active: true, is_customer: false }, { onConflict: "id" });
  if (e2) return dbError(e2);
  return json({ id }, 201);
}
