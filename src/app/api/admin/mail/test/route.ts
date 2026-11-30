import { NextResponse } from "next/server";
import { fail, json, requirePerm } from "@/lib/admin-api";
import { MAIL_DEFAULTS, isEmail, loadMailSettings, mailError, mailProblem, sendMail, type MailSettings } from "@/lib/mail";
import { getSettings } from "@/lib/data";

/* POST /api/admin/mail/test: send a test email with the settings on screen (saved password if the field is blank). */
export async function POST(req: Request) {
  const ctx = await requirePerm("mail.manage"); if (ctx instanceof NextResponse) return ctx;
  const body = await req.json().catch(() => ({}));
  const to = String(body.to || "").trim();
  if (!isEmail(to)) return fail("Enter an email address to send the test to.");

  let saved: MailSettings;
  try { saved = await loadMailSettings(ctx.supabase); } catch (e) { return fail(e instanceof Error ? e.message : String(e)); }
  const m: MailSettings = {
    ...MAIL_DEFAULTS, ...saved,
    smtp_host: String(body.smtp_host ?? saved.smtp_host), smtp_port: Number(body.smtp_port ?? saved.smtp_port),
    smtp_secure: !!(body.smtp_secure ?? saved.smtp_secure), smtp_user: String(body.smtp_user ?? saved.smtp_user),
    smtp_pass: body.clear_password ? "" : body.smtp_pass ? String(body.smtp_pass).trim() : saved.smtp_pass,
    from_name: String(body.from_name ?? saved.from_name), from_email: String(body.from_email ?? saved.from_email),
  };
  const problem = mailProblem(m);
  if (problem) return fail(problem);

  const { site_name } = await getSettings();
  try {
    const id = await sendMail(m, {
      to,
      subject: `Test email from the ${site_name} CMS`,
      text: `It works. Free-pilot form emails will be sent from ${m.from_email} through ${m.smtp_host}:${m.smtp_port}.`,
      html: `<p style="font-family:Helvetica,Arial,sans-serif;font-size:15px">It works. Free-pilot form emails will be sent from <b>${m.from_email}</b> through <b>${m.smtp_host}:${m.smtp_port}</b>.</p>`,
    });
    return json({ ok: true, messageId: id });
  } catch (e) {
    const err = e as { code?: string; response?: string; message?: string };
    console.error("[mail/test] send failed:", err?.code, err?.response || err?.message);
    return fail(mailError(e), 400);
  }
}
