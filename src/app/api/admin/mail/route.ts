import { NextResponse } from "next/server";
import { dbError, fail, json, requirePerm } from "@/lib/admin-api";
import { MAIL_COLUMNS, MAIL_DEFAULTS, isEmail, loadMailSettings, mailProblem, recipients, type MailSettings } from "@/lib/mail";
import { hasServiceKey } from "@/lib/supabase/admin";

/* Mail settings for the free-pilot form. The SMTP password is write-only: it is never sent back to the browser. */
const forBrowser = (m: MailSettings) => {
  const { smtp_pass, ...rest } = m;
  return { ...rest, smtp_pass: "", has_password: !!smtp_pass, server_ready: hasServiceKey };
};

export async function GET() {
  const ctx = await requirePerm("mail.manage"); if (ctx instanceof NextResponse) return ctx;
  try { return json(forBrowser(await loadMailSettings(ctx.supabase))); }
  catch (e) { return fail(missingTable(e), 400); }
}

export async function PUT(req: Request) {
  const ctx = await requirePerm("mail.manage"); if (ctx instanceof NextResponse) return ctx;
  const body = await req.json().catch(() => ({}));
  let current: MailSettings;
  try { current = await loadMailSettings(ctx.supabase); } catch (e) { return fail(missingTable(e), 400); }

  const next: MailSettings = { ...current };
  for (const k of MAIL_COLUMNS) {
    if (k === "smtp_pass" || !(k in body)) continue;
    const d = MAIL_DEFAULTS[k];
    (next as any)[k] = typeof d === "boolean" ? !!body[k] : typeof d === "number" ? Math.round(Number(body[k]) || 0) : String(body[k] ?? "").slice(0, k === "autoreply_body" ? 5000 : 500);
  }
  // Blank password field = keep the saved one.
  if (body.clear_password) next.smtp_pass = "";
  else if (typeof body.smtp_pass === "string" && body.smtp_pass !== "") next.smtp_pass = body.smtp_pass.trim().slice(0, 500);

  if (next.enabled) {
    const problem = mailProblem(next);
    if (problem) return fail(problem);
    const to = recipients(next.notify_to);
    if (!to.length) return fail("Add at least one address under 'Send notifications to'.");
    const bad = to.find(a => !isEmail(a));
    if (bad) return fail(`"${bad}" isn't a valid email address.`);
  }
  const { updated_at: _u, ...row } = next;
  const { error } = await ctx.supabase.from("mail_settings").upsert({ id: 1, ...row });
  if (error) return dbError(error);
  return json(forBrowser(await loadMailSettings(ctx.supabase)));
}

function missingTable(e: unknown) {
  const msg = e instanceof Error ? e.message : String(e);
  return /mail_settings/.test(msg) && /exist|find|schema cache/i.test(msg)
    ? "The mail_settings table is missing. Run supabase/migrations/0002_mail.sql in the Supabase SQL editor."
    : msg;
}
