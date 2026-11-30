import { createHmac } from "node:crypto";
import { after, NextResponse } from "next/server";
import { hasSupabase } from "@/lib/supabase/env";
import { publicClient } from "@/lib/supabase/public";
import { serviceClient } from "@/lib/supabase/admin";
import { getSettings } from "@/lib/data";
import { autoReplyEmail, loadMailSettings, mailError, mailProblem, notificationEmail, recipients, sendMail } from "@/lib/mail";
import { siteUrl } from "@/lib/site";

const LIMITS: Record<string, number> = { name: 200, email: 320, sites: 2000, fields: 5000, frequency: 100, budget: 100, page: 300 };
const WINDOW_MIN = 10, MAX_PER_WINDOW = 3;

/* POST /api/leads: the free-pilot form. Saves the lead, then emails the team (and optionally the sender)
   using the SMTP settings from CMS > Settings > Email. */
export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }

  // Bots fill the hidden field; pretend it worked.
  if (body.company_website) return NextResponse.json({ ok: true });

  const lead: Record<string, string> = {};
  for (const [k, max] of Object.entries(LIMITS)) lead[k] = String(body[k] ?? "").trim().slice(0, max);
  if (!lead.name || !lead.sites || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(lead.email)) {
    return NextResponse.json({ error: "Add your name, a valid work email and the site you need." }, { status: 400 });
  }
  if (!hasSupabase) return NextResponse.json({ error: "The form isn't connected yet. Email us instead." }, { status: 503 });

  const admin = serviceClient();
  if (!admin) {
    // Without the secret key the lead is still saved (row-level security allows inserts), but no email goes out.
    const { error } = await publicClient().from("leads").insert(lead);
    if (error) return failed(error.message);
    console.warn("[leads] SUPABASE_SERVICE_ROLE_KEY is not set on the server, so no notification email was sent.");
    return NextResponse.json({ ok: true });
  }

  // Rate limit: a few requests per sender and per IP every few minutes. The IP is stored only as a keyed hash.
  const ip = (req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip") || "").split(",")[0].trim();
  const ipHash = ip ? createHmac("sha256", process.env.SUPABASE_SERVICE_ROLE_KEY!).update(ip).digest("hex").slice(0, 32) : "";
  const since = new Date(Date.now() - WINDOW_MIN * 60_000).toISOString();
  const recent = async (col: string, val: string) => {
    if (!val) return 0;
    const { count } = await admin.from("leads").select("id", { count: "exact", head: true }).eq(col, val).gte("created_at", since);
    return count || 0;
  };
  const [byIp, byEmail] = await Promise.all([recent("ip_hash", ipHash), recent("email", lead.email)]);
  if (byIp >= MAX_PER_WINDOW || byEmail >= MAX_PER_WINDOW) {
    return NextResponse.json({ error: "We already have your request. The team will be in touch soon." }, { status: 429 });
  }

  const { data: saved, error } = await admin.from("leads").insert({ ...lead, ip_hash: ipHash }).select("id").single();
  if (error) return failed(error.message);

  // Send after responding, so the visitor isn't kept waiting on the mail server.
  after(async () => {
    let status = "", problem = "";
    try {
      const [mail, settings] = await Promise.all([loadMailSettings(admin), getSettings()]);
      if (!mail.enabled) return;
      problem = mailProblem(mail) || (recipients(mail.notify_to).length ? "" : "Add at least one address under 'Send notifications to'.");
      if (problem) { status = "failed"; return; }
      const base = siteUrl(settings) || new URL(req.url).origin;
      await sendMail(mail, notificationEmail(mail, lead as any, settings.site_name, `${base}/admin/leads`));
      status = "sent";
      if (mail.autoreply_enabled) {
        try { await sendMail(mail, autoReplyEmail(mail, lead as any, settings.site_name)); }
        catch (e) { problem = "Team notified, but the auto-reply failed: " + mailError(e); }
      }
    } catch (e) {
      status = "failed"; problem = mailError(e);
      console.error("[leads] email failed:", problem);
    } finally {
      if (status) await admin.from("leads").update({ email_status: status, email_error: problem.slice(0, 500) }).eq("id", saved.id);
    }
  });

  return NextResponse.json({ ok: true });
}

function failed(message: string) {
  console.error("[leads] insert failed:", message);
  return NextResponse.json({ error: "That didn't send. Please try again in a minute." }, { status: 500 });
}
