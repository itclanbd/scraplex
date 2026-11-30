import "server-only";
import nodemailer from "nodemailer";
import type { SupabaseClient } from "@supabase/supabase-js";
import { esc } from "./util";
import type { Lead } from "./types";

/* Email for the free-pilot form: SMTP settings live in public.mail_settings (admins only). */

export interface MailSettings {
  enabled: boolean;
  smtp_host: string;
  smtp_port: number;
  smtp_secure: boolean;
  smtp_user: string;
  smtp_pass: string;
  from_name: string;
  from_email: string;
  notify_to: string;
  notify_subject: string;
  autoreply_enabled: boolean;
  autoreply_subject: string;
  autoreply_body: string;
  updated_at?: string;
}

export const MAIL_DEFAULTS: MailSettings = {
  enabled: false,
  smtp_host: "",
  smtp_port: 587,
  smtp_secure: false,
  smtp_user: "",
  smtp_pass: "",
  from_name: "Scraplex",
  from_email: "",
  notify_to: "",
  notify_subject: "New pilot request from {name}",
  autoreply_enabled: false,
  autoreply_subject: "We got your request, {first_name}",
  autoreply_body:
    "Hi {first_name},\n\nThanks for asking for a free pilot. We have your request for {sites}, and the team will reply within one working day with a plan for your 100 sample rows.\n\nThe {site_name} team",
};

export const MAIL_COLUMNS = Object.keys(MAIL_DEFAULTS).filter(k => k !== "updated_at") as (keyof MailSettings)[];
export const isEmail = (s: string) => /^[^@\s<>,;"]+@[^@\s<>,;"]+\.[^@\s<>,;"]+$/.test(s.trim());
export const recipients = (s: string) => s.split(/[,;\s]+/).map(x => x.trim()).filter(Boolean);

export async function loadMailSettings(db: SupabaseClient): Promise<MailSettings> {
  const { data, error } = await db.from("mail_settings").select("*").eq("id", 1).maybeSingle();
  if (error) throw new Error(error.message);
  return { ...MAIL_DEFAULTS, ...(data || {}) };
}

/** Returns a reason the settings can't send, or null when they look complete. */
export function mailProblem(m: MailSettings): string | null {
  if (!m.smtp_host.trim()) return "Add the SMTP server.";
  if (!m.smtp_port || m.smtp_port < 1 || m.smtp_port > 65535) return "The SMTP port should be a number like 587 or 465.";
  if (!isEmail(m.from_email)) return "Add a valid 'from' email address.";
  if (m.smtp_user && !m.smtp_pass) return "Add the SMTP password.";
  return null;
}

/** Fill {placeholders}; values are stripped of line breaks in subjects. */
export function fillTemplate(tpl: string, vars: Record<string, string>, oneLine = false) {
  return tpl.replace(/\{(\w+)\}/g, (m, k) => {
    if (!(k in vars)) return m;
    const v = vars[k] ?? "";
    return oneLine ? v.replace(/[\r\n]+/g, " ") : v;
  });
}

function transport(m: MailSettings) {
  return nodemailer.createTransport({
    host: m.smtp_host.trim(),
    port: Number(m.smtp_port),
    secure: !!m.smtp_secure,
    auth: m.smtp_user ? { user: m.smtp_user.trim(), pass: m.smtp_pass.trim() } : undefined,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
}

const from = (m: MailSettings) => ({ name: m.from_name || "", address: m.from_email.trim() });

export async function sendMail(m: MailSettings, msg: { to: string | string[]; subject: string; text: string; html: string; replyTo?: string }) {
  const info = await transport(m).sendMail({ from: from(m), ...msg });
  return info.messageId as string;
}

const textToHtml = (t: string) => esc(t).replace(/\r?\n/g, "<br>");

function layout(title: string, inner: string, siteName: string) {
  return `<!doctype html><html><body style="margin:0;background:#F3F4F1;font-family:Helvetica,Arial,sans-serif;color:#18201C">
<div style="max-width:600px;margin:0 auto;padding:24px">
<div style="background:#fff;border:2px solid #18201C;border-radius:12px;padding:24px">
<div style="font-weight:800;font-size:18px;margin-bottom:16px"><span style="display:inline-block;background:#F5D90A;border:2px solid #18201C;border-radius:6px;padding:2px 6px;margin-right:8px">${esc(siteName.slice(0, 2))}</span>${esc(siteName)}</div>
<h1 style="font-size:20px;margin:0 0 16px">${esc(title)}</h1>
${inner}
</div></div></body></html>`;
}

export function leadVars(lead: Pick<Lead, "name" | "email" | "sites" | "fields" | "frequency" | "budget" | "page">, siteName: string) {
  return {
    name: lead.name, first_name: lead.name.split(/\s+/)[0] || lead.name, email: lead.email, sites: lead.sites,
    fields: lead.fields || "-", frequency: lead.frequency || "-", budget: lead.budget || "-", page: lead.page || "-", site_name: siteName,
  };
}

/** Email to the team about a new lead. */
export function notificationEmail(m: MailSettings, lead: Parameters<typeof leadVars>[0], siteName: string, adminUrl: string) {
  const v = leadVars(lead, siteName);
  const rows: [string, string][] = [["Name", v.name], ["Email", v.email], ["Sites", v.sites], ["Data needed", v.fields], ["How often", v.frequency], ["Budget", v.budget], ["Sent from", v.page]];
  const table = `<table cellpadding="8" style="border-collapse:collapse;width:100%;font-size:15px">${rows.map(([k, val]) =>
    `<tr><td style="border-bottom:1px solid #D2D7D1;color:#59635D;width:120px;vertical-align:top">${k}</td><td style="border-bottom:1px solid #D2D7D1;white-space:pre-wrap">${k === "Email" ? `<a href="mailto:${esc(val)}">${esc(val)}</a>` : esc(val)}</td></tr>`).join("")}</table>`;
  const button = adminUrl ? `<p style="margin:20px 0 0"><a href="${esc(adminUrl)}" style="display:inline-block;background:#F5D90A;color:#18201C;border:2px solid #18201C;border-radius:8px;padding:10px 16px;font-weight:700;text-decoration:none">Open in the CMS</a></p>` : "";
  return {
    to: recipients(m.notify_to),
    replyTo: lead.email,
    subject: fillTemplate(m.notify_subject || MAIL_DEFAULTS.notify_subject, v, true),
    text: rows.map(([k, val]) => `${k}: ${val}`).join("\n") + (adminUrl ? `\n\nOpen in the CMS: ${adminUrl}` : "") + "\n\nReply to this email to answer the sender.",
    html: layout("New free-pilot request", table + button + `<p style="color:#59635D;font-size:13px;margin-top:16px">Reply to this email to answer ${esc(v.first_name)} directly.</p>`, siteName),
  };
}

/** Optional confirmation sent to the person who filled in the form. */
export function autoReplyEmail(m: MailSettings, lead: Parameters<typeof leadVars>[0], siteName: string) {
  const v = leadVars(lead, siteName);
  const body = fillTemplate(m.autoreply_body || MAIL_DEFAULTS.autoreply_body, v);
  const subject = fillTemplate(m.autoreply_subject || MAIL_DEFAULTS.autoreply_subject, v, true);
  return {
    to: lead.email,
    replyTo: recipients(m.notify_to)[0] || m.from_email,
    subject,
    text: body,
    html: layout(subject, `<div style="font-size:15px;line-height:1.6">${textToHtml(body)}</div>`, siteName),
  };
}

/** Make SMTP errors readable for editors. */
export function mailError(e: unknown): string {
  const err = e as { code?: string; responseCode?: number; message?: string; response?: string };
  const said = (err?.response || err?.message || String(e)).trim();
  const server = ` The server said: "${said}"`;
  // Brevo refuses unknown IPs during login with 525, which nodemailer reports as EAUTH.
  if (/unauthori[sz]ed ip|ip address.*not (allowed|authori)/i.test(said))
    return "The SMTP server blocked this server's IP address. In Brevo, open Security > Authorised IPs and turn the blocking off (Vercel sends from changing IPs), or approve the IP from Brevo's 'new IP' email." + server;
  if (/not (yet )?activated|account.*(suspended|disabled|under review)/i.test(said))
    return "The SMTP account isn't allowed to send yet. Check the account status with your email provider." + server;
  if (/sender|from address|not verified|unverified/i.test(said))
    return "The 'from' address isn't verified with your email provider. In Brevo, add it under Senders, Domains & Dedicated IPs > Senders, or authenticate the domain." + server;
  if (err?.code === "EAUTH" || err?.responseCode === 535)
    return "The SMTP server rejected the login. For Brevo the username is the SMTP login shown under SMTP & API (like 1a2b3c@smtp-brevo.com), not your account email, and the password is an SMTP key (xsmtpsib-…), not an API key. Gmail and Outlook need an app password." + server;
  if (/wrong version number|ssl3_get_record|EPROTO/i.test(said))
    return "The security setting doesn't match the port. Use STARTTLS with port 587, or SSL/TLS with port 465." + server;
  if (err?.code === "ECONNECTION" || err?.code === "ETIMEDOUT" || err?.code === "ESOCKET" || err?.code === "EDNS")
    return `Can't connect to the SMTP server. Check the server, port and security setting (587 with STARTTLS, or 465 with SSL/TLS).` + server;
  if (err?.code === "EENVELOPE") return `A recipient was refused.` + server;
  return said;
}
