"use client";
import { useState } from "react";
import { Card, ErrorBox, Loading, SaveBar, useToast } from "../ui";
import { useDraft } from "../useDraft";
import { NumInput } from "../fields";
import { errorMessage, useGetMailQuery, useGetProfileQuery, useSaveMailMutation, useTestMailMutation, type MailSettingsView } from "@/lib/store/api";

const PRESETS: { key: string; label: string; host: string; port: number; secure: boolean; user?: string; note: string }[] = [
  { key: "gmail", label: "Gmail / Google Workspace", host: "smtp.gmail.com", port: 587, secure: false, note: "Use an app password (Google Account > Security > App passwords), not your normal password." },
  { key: "outlook", label: "Outlook / Microsoft 365", host: "smtp.office365.com", port: 587, secure: false, note: "SMTP AUTH must be turned on for the mailbox in the Microsoft 365 admin centre." },
  { key: "zoho", label: "Zoho Mail", host: "smtp.zoho.com", port: 465, secure: true, note: "Use smtp.zoho.eu or smtp.zoho.in if your account is in those regions." },
  { key: "brevo", label: "Brevo", host: "smtp-relay.brevo.com", port: 587, secure: false, note: "Username and password are the SMTP login and key from Brevo > SMTP & API." },
  { key: "resend", label: "Resend", host: "smtp.resend.com", port: 465, secure: true, user: "resend", note: "Username is 'resend'; the password is an API key. The from address must be on a verified domain." },
  { key: "sendgrid", label: "SendGrid", host: "smtp.sendgrid.net", port: 587, secure: false, user: "apikey", note: "Username is 'apikey'; the password is your API key." },
  { key: "mailgun", label: "Mailgun", host: "smtp.mailgun.org", port: 587, secure: false, note: "Use the SMTP credentials of your Mailgun domain." },
  { key: "ses", label: "Amazon SES", host: "email-smtp.us-east-1.amazonaws.com", port: 587, secure: false, note: "Change the region in the host if yours isn't us-east-1. Use SES SMTP credentials." },
];
const PLACEHOLDERS = "{name}, {first_name}, {email}, {sites}, {fields}, {frequency}, {budget}, {page}, {site_name}";

export function MailSettingsPanel() {
  const { data, isLoading, error, refetch } = useGetMailQuery();
  const [save] = useSaveMailMutation();
  const [test, { isLoading: testing }] = useTestMailMutation();
  const me = useGetProfileQuery().data;
  const toast = useToast();
  const { draft, setDraft, dirty, saving, save: doSave, reset } = useDraft<MailSettingsView>(data, d => save(d) as any, "Email settings saved.");
  const [testTo, setTestTo] = useState("");
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [note, setNote] = useState("");

  if (isLoading || (!draft && !error)) return <Loading />;
  if (error || !draft) return <ErrorBox text={errorMessage(error)} retry={refetch} />;
  const set = (p: Partial<MailSettingsView>) => { setDraft({ ...draft, ...p }); setResult(null); };
  const security = draft.smtp_secure ? "ssl" : "starttls";

  return (
    <>
      {!draft.server_ready ? (
        <p className="a-warn"><b>Emails can&apos;t be sent yet.</b> Add <code>SUPABASE_SERVICE_ROLE_KEY</code> to the server&apos;s environment variables (on Vercel: Settings &gt; Environment Variables, then redeploy). Form submissions are still saved under Leads.</p>
      ) : null}

      <Card title="Free-pilot form emails">
        <label className="f-check mail-switch">
          <input type="checkbox" checked={draft.enabled} onChange={e => set({ enabled: e.target.checked })} />
          Email the team when someone submits the free-pilot form
        </label>
        <p className="f-help">Every submission is saved under Leads either way. Each lead shows whether its email went out.</p>
      </Card>

      <Card title="SMTP server">
        <div className="f-grid">
          <label className="f-row wide">
            <span className="f-label">Provider</span>
            <select className="f-in" value="" onChange={e => {
              const p = PRESETS.find(x => x.key === e.target.value); if (!p) return;
              set({ smtp_host: p.host, smtp_port: p.port, smtp_secure: p.secure, ...(p.user ? { smtp_user: p.user } : {}) });
              setNote(p.note);
            }}>
              <option value="">Fill in from a provider…</option>
              {PRESETS.map(p => <option key={p.key} value={p.key}>{p.label}</option>)}
            </select>
            {note ? <small className="f-help">{note}</small> : null}
          </label>
          <label className="f-row"><span className="f-label">Server</span><input className="f-in" value={draft.smtp_host} placeholder="smtp.example.com" onChange={e => set({ smtp_host: e.target.value })} /></label>
          <div className="f-grid mail-port">
            <label className="f-row"><span className="f-label">Port</span><NumInput value={draft.smtp_port} onChange={v => set({ smtp_port: v })} /></label>
            <label className="f-row"><span className="f-label">Security</span>
              <select className="f-in" value={security} onChange={e => {
                const ssl = e.target.value === "ssl";
                set({ smtp_secure: ssl, smtp_port: ssl && draft.smtp_port === 587 ? 465 : !ssl && draft.smtp_port === 465 ? 587 : draft.smtp_port });
              }}>
                <option value="starttls">STARTTLS (usually 587)</option>
                <option value="ssl">SSL/TLS (usually 465)</option>
              </select>
            </label>
          </div>
          <label className="f-row"><span className="f-label">Username</span><input className="f-in" value={draft.smtp_user} autoComplete="off" onChange={e => set({ smtp_user: e.target.value })} /></label>
          <label className="f-row">
            <span className="f-label">Password</span>
            <input className="f-in" type="password" autoComplete="new-password" value={draft.smtp_pass} disabled={!!draft.clear_password}
              placeholder={draft.has_password ? "Saved. Leave blank to keep it." : ""} onChange={e => set({ smtp_pass: e.target.value })} />
            {draft.has_password ? <label className="f-check"><input type="checkbox" checked={!!draft.clear_password} onChange={e => set({ clear_password: e.target.checked, smtp_pass: "" })} /> Remove the saved password</label> : null}
            <small className="f-help">Stored in the database where only admins&apos; server requests can read it. It is never shown again.</small>
          </label>
          <label className="f-row"><span className="f-label">From name</span><input className="f-in" value={draft.from_name} onChange={e => set({ from_name: e.target.value })} /></label>
          <label className="f-row"><span className="f-label">From email</span><input className="f-in" type="email" value={draft.from_email} placeholder="hello@yourdomain.com" onChange={e => set({ from_email: e.target.value })} />
            <small className="f-help">An address your SMTP account is allowed to send from.</small></label>
        </div>
      </Card>

      <Card title="Notification to the team">
        <div className="f-grid">
          <label className="f-row wide"><span className="f-label">Send notifications to</span><input className="f-in" value={draft.notify_to} placeholder="sales@yourdomain.com, you@yourdomain.com" onChange={e => set({ notify_to: e.target.value })} />
            <small className="f-help">One or more addresses, separated by commas. Replying to the notification answers the sender.</small></label>
          <label className="f-row wide"><span className="f-label">Subject</span><input className="f-in" value={draft.notify_subject} onChange={e => set({ notify_subject: e.target.value })} />
            <small className="f-help">You can use {PLACEHOLDERS}.</small></label>
        </div>
      </Card>

      <Card title="Auto-reply to the sender">
        <label className="f-check mail-switch">
          <input type="checkbox" checked={draft.autoreply_enabled} onChange={e => set({ autoreply_enabled: e.target.checked })} />
          Send a confirmation email to the person who filled in the form
        </label>
        {draft.autoreply_enabled ? (
          <div className="f-grid" style={{ marginTop: 16 }}>
            <label className="f-row wide"><span className="f-label">Subject</span><input className="f-in" value={draft.autoreply_subject} onChange={e => set({ autoreply_subject: e.target.value })} /></label>
            <label className="f-row wide"><span className="f-label">Message</span><textarea className="f-in" rows={8} value={draft.autoreply_body} onChange={e => set({ autoreply_body: e.target.value })} />
              <small className="f-help">Plain text. You can use {PLACEHOLDERS}.</small></label>
          </div>
        ) : null}
      </Card>

      <Card title="Send a test email">
        <form className="mail-test" onSubmit={async e => {
          e.preventDefault(); setResult(null);
          const r = await test({ ...draft, to: testTo || me?.email || "" });
          if ("error" in r) setResult({ ok: false, text: errorMessage(r.error) });
          else { setResult({ ok: true, text: `Sent to ${testTo || me?.email}. Check the inbox (and the spam folder).` }); toast("Test email sent."); }
        }}>
          <input className="f-in" type="email" value={testTo} placeholder={me?.email || "you@example.com"} onChange={e => setTestTo(e.target.value)} aria-label="Send the test to" />
          <button className="a-btn" disabled={testing}>{testing ? "Sending…" : "Send test"}</button>
        </form>
        <small className="f-help">Uses the settings on this screen, even before you save them.</small>
        {result ? <p className={result.ok ? "a-ok" : "a-error"} style={{ marginTop: 12 }}>{result.text}</p> : null}
      </Card>

      <SaveBar dirty={dirty} saving={saving} onSave={doSave} onReset={reset} />
    </>
  );
}
