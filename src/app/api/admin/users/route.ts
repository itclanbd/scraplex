import { NextResponse } from "next/server";
import { dbError, fail, json, requirePerm } from "@/lib/admin-api";
import { hasServiceKey, serviceClient } from "@/lib/supabase/admin";
import { grantProblem, roleByKey } from "@/lib/users-api";

const isEmail = (s: string) => /^[^@\s<>,;"]+@[^@\s<>,;"]+\.[^@\s<>,;"]+$/.test(s);

/* GET: everyone with a CMS account. POST: add a user with a password and role. */
export async function GET() {
  const ctx = await requirePerm("users.view"); if (ctx instanceof NextResponse) return ctx;
  const { data, error } = await ctx.supabase.from("profiles").select("id, email, full_name, avatar_url, role, active, created_at").order("created_at");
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
  if (error) {
    if (/already been registered|already exists/i.test(error.message)) return fail("A user with that email already exists.", 409);
    return fail(error.message);
  }
  // The signup trigger made the profile with no access; set the chosen role.
  const { error: e2 } = await admin.from("profiles").upsert({ id: data.user.id, email, full_name, role: roleKey, active: true }, { onConflict: "id" });
  if (e2) return dbError(e2);
  return json({ id: data.user.id }, 201);
}
