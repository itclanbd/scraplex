"use client";
import { useEffect, useMemo, useState } from "react";
import NextLink from "next/link";
import { Card, Empty, ErrorBox, Header, Loading, SaveBar, Status, initials, isDirty, timeAgo, useSaveKey, useToast, useUnsaved } from "../ui";
import { SchemaForm, FieldInput, ReadOnly } from "../fields";
import { MenuEditor } from "../MenuEditor";
import { MediaLibrary } from "../MediaLibrary";
import { useDraft } from "../useDraft";
import { MailSettingsPanel } from "./Mail";
import { Guard, ReadOnlyNote, useCan } from "../perms";
import { guideTemplateFields, scraperTemplateFields, settingsGeneralFields, settingsSeoFields } from "@/lib/cms/schemas";
import {
  errorMessage, useDeleteLeadMutation, useGetMenusQuery, useGetProfileQuery, useGetSettingsQuery, useGetStatsQuery,
  useListLeadsQuery, useSaveMenuMutation, useSaveProfileMutation, useSaveSettingsMutation, useUpdateLeadMutation,
} from "@/lib/store/api";
import { browserClient } from "@/lib/supabase/browser";
import type { Lead, Menu, Settings } from "@/lib/types";

/* ---------- Dashboard ---------- */
export function Dashboard() {
  const { data, isLoading, error, refetch } = useGetStatsQuery();
  const c = useCan();
  const name = useGetProfileQuery().data?.full_name || "";
  return (
    <>
      <Header title={`Hello${name ? ", " + name.split(" ")[0] : ""}`} sub="Changes you save go live on the site straight away." />
      {isLoading ? <Loading /> : error ? <ErrorBox text={errorMessage(error)} retry={refetch} /> : data ? (
        <>
          <div className="a-stats">
            {data.pages !== null ? <NextLink href="/admin/pages" className="a-stat"><b>{data.pages}</b><span>pages</span></NextLink> : null}
            {data.scrapers !== null ? <NextLink href="/admin/scrapers" className="a-stat"><b>{data.scrapers}</b><span>scrapers</span></NextLink> : null}
            {data.guides !== null ? <NextLink href="/admin/guides" className="a-stat"><b>{data.guides}</b><span>guides</span></NextLink> : null}
            {data.new_leads !== null ? <NextLink href="/admin/leads" className={"a-stat" + (data.new_leads ? " hot" : "")}><b>{data.new_leads}</b><span>new leads</span></NextLink> : null}
          </div>
          <div className="a-two">
            {data.recent_leads ? <Card title="Latest leads" actions={<NextLink className="a-btn sm ghost" href="/admin/leads">All leads</NextLink>}>
              {!data.recent_leads?.length ? <Empty>No leads yet. They arrive from the free-pilot form.</Empty> : (
                <ul className="a-feed">
                  {data.recent_leads.map(l => <li key={l.id}><b>{l.name}</b> <span className="a-muted">{l.email}</span><br /><span>{l.sites}</span> <Status value={l.status} /> <small className="a-muted">{timeAgo(l.created_at)}</small></li>)}
                </ul>
              )}
            </Card> : null}
            <Card title="Quick links">
              <ul className="a-links">
                {c("pages.view") ? <li><NextLink href="/admin/pages">Edit the home page and other pages</NextLink></li> : null}
                {c("menus.view") ? <li><NextLink href="/admin/menus">Change the header and footer menus</NextLink></li> : null}
                {c("guides.edit") ? <li><NextLink href="/admin/guides">Write a new guide</NextLink></li> : null}
                {c("media.upload") ? <li><NextLink href="/admin/media">Upload images</NextLink></li> : null}
                {c("settings.view") ? <li><NextLink href="/admin/settings">Site name, footer, SEO and analytics</NextLink></li> : null}
                {c("users.manage") ? <li><NextLink href="/admin/users">Add a user or change someone&apos;s role</NextLink></li> : null}
                <li><NextLink href="/admin/profile">Change your password</NextLink></li>
              </ul>
            </Card>
          </div>
        </>
      ) : null}
    </>
  );
}

/* ---------- Menus ---------- */
export function MenusScreen() {
  const { data, isLoading, error, refetch } = useGetMenusQuery();
  const [save] = useSaveMenuMutation();
  const [key, setKey] = useState("header");
  const [drafts, setDrafts] = useState<Record<string, Menu>>({});
  const canEdit = useCan()("menus.edit");
  const [saving, setSaving] = useState(false);
  const toast = useToast();
  useEffect(() => { if (data) setDrafts(Object.fromEntries(data.map(m => [m.key, structuredClone(m)]))); }, [data]);
  const orig = useMemo(() => Object.fromEntries((data || []).map(m => [m.key, JSON.stringify(m.items)])), [data]);
  const dirtyKeys = Object.keys(drafts).filter(k => JSON.stringify(drafts[k].items) !== orig[k]);
  const dirty = dirtyKeys.length > 0;
  useUnsaved(dirty);
  const doSave = async () => {
    if (!dirty) return;
    setSaving(true);
    for (const k of dirtyKeys) {
      const r = await save(drafts[k]);
      if ("error" in r) { toast(errorMessage(r.error), "err"); setSaving(false); return; }
    }
    setSaving(false); toast("Menus saved. The site is updated.");
  };
  useSaveKey(doSave, canEdit);
  if (isLoading) return <Loading />;
  if (error) return <ErrorBox text={errorMessage(error)} retry={refetch} />;
  const m = drafts[key];
  return (
    <>
      <Header title="Menus" sub="The header links and the footer columns. Top-level footer items are column headings; their child links are listed under them." />
      <div className="a-tabs" role="tablist">
        {Object.values(drafts).sort((a, b) => (a.key === "header" ? -1 : b.key === "header" ? 1 : a.key.localeCompare(b.key))).map(x => <button key={x.key} role="tab" aria-selected={x.key === key} onClick={() => setKey(x.key)}>{x.name || x.key}{dirtyKeys.includes(x.key) ? " •" : ""}</button>)}
      </div>
      <ReadOnlyNote text={canEdit ? "" : "Read only: your role can view menus but not change them."} />
      {m ? <fieldset className="a-fieldset" disabled={!canEdit}><Card><MenuEditor items={m.items} maxDepth={1} onChange={items => setDrafts({ ...drafts, [key]: { ...m, items } })} /></Card></fieldset> : <Empty>No menu.</Empty>}
      {canEdit ? <SaveBar dirty={dirty} saving={saving} onSave={doSave} onReset={() => data && setDrafts(Object.fromEntries(data.map(x => [x.key, structuredClone(x)])))} /> : null}
    </>
  );
}

/* ---------- Media ---------- */
export function MediaScreen() {
  return (
    <>
      <Header title="Media" sub="Images and files stored in Supabase Storage. Pick them from any image field, or copy a link." />
      <Card><MediaLibrary /></Card>
    </>
  );
}

/* ---------- Leads ---------- */
const LEAD_STATUSES: Lead["status"][] = ["new", "contacted", "won", "lost", "spam"];

export function LeadsScreen() {
  const [filter, setFilter] = useState("all");
  const { data, isLoading, error, refetch } = useListLeadsQuery(filter);
  const [update] = useUpdateLeadMutation();
  const [del] = useDeleteLeadMutation();
  const [open, setOpen] = useState<string | null>(null);
  const toast = useToast();
  const c = useCan();
  const canEdit = c("leads.edit"), canDelete = c("leads.delete"), canMail = c("mail.manage");
  const run = async (p: Promise<any>, ok: string) => { const r = await p; toast("error" in r ? errorMessage(r.error) : ok, "error" in r ? "err" : "ok"); };
  const csv = () => {
    const rows = [["date", "name", "email", "sites", "fields", "frequency", "budget", "status", "notes", "email_status"], ...(data || []).map(l => [l.created_at, l.name, l.email, l.sites, l.fields, l.frequency, l.budget, l.status, l.notes, l.email_status || ""])];
    const blob = new Blob([rows.map(r => r.map(c => `"${String(c ?? "").replace(/"/g, '""')}"`).join(",")).join("\n")], { type: "text/csv" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `leads-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
  };
  return (
    <>
      <Header title="Leads" sub="Requests from the free-pilot form." actions={<>{canMail ? <NextLink className="a-btn ghost" href="/admin/settings?tab=email">Email settings</NextLink> : null}<button className="a-btn" onClick={csv} disabled={!data?.length}>Export CSV</button></>} />
      <div className="a-tabs">{["all", ...LEAD_STATUSES].map(s => <button key={s} aria-selected={filter === s} onClick={() => setFilter(s)}>{s[0].toUpperCase() + s.slice(1)}</button>)}</div>
      <Card>
        {isLoading ? <Loading /> : error ? <ErrorBox text={errorMessage(error)} retry={refetch} /> : !data?.length ? <Empty>No leads here.</Empty> : (
          <table className="a-table">
            <thead><tr><th>From</th><th>Wants</th><th>Status</th><th>Email</th><th>Received</th><th></th></tr></thead>
            <tbody>
              {data.map(l => (
                <LeadRow key={l.id} l={l} canEdit={canEdit} canDelete={canDelete} open={open === l.id} onToggle={() => setOpen(open === l.id ? null : l.id)}
                  onStatus={s => run(update({ id: l.id, status: s }), "Status updated.")}
                  onNotes={n => run(update({ id: l.id, notes: n }), "Notes saved.")}
                  onDelete={() => { if (confirm(`Delete the lead from ${l.name}?`)) run(del(l.id), "Lead deleted."); }} />
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </>
  );
}

function EmailStatus({ l }: { l: Lead }) {
  if (l.email_status === "sent") return <span className="a-badge s-published" title={l.email_error || "The team was notified by email."}>{l.email_error ? "sent, see note" : "sent"}</span>;
  if (l.email_status === "failed") return <span className="a-badge s-lost" title={l.email_error}>failed</span>;
  return <span className="a-muted" title="Email was off or not set up when this lead arrived.">—</span>;
}

function LeadRow({ l, canEdit, canDelete, open, onToggle, onStatus, onNotes, onDelete }: { l: Lead; canEdit: boolean; canDelete: boolean; open: boolean; onToggle: () => void; onStatus: (s: Lead["status"]) => void; onNotes: (n: string) => void; onDelete: () => void }) {
  const [notes, setNotes] = useState(l.notes);
  return (
    <>
      <tr className={open ? "a-open" : ""}>
        <td><button className="a-linkbtn a-strong" onClick={onToggle}>{l.name}</button><div className="a-muted"><a href={`mailto:${l.email}`}>{l.email}</a></div></td>
        <td className="a-clip">{l.sites}</td>
        <td><select className="f-in a-status-sel" value={l.status} disabled={!canEdit} onChange={e => onStatus(e.target.value as Lead["status"])}>{LEAD_STATUSES.map(s => <option key={s}>{s}</option>)}</select></td>
        <td><EmailStatus l={l} /></td>
        <td className="a-muted" title={new Date(l.created_at).toLocaleString()}>{timeAgo(l.created_at)}</td>
        <td className="a-right"><button className="a-btn sm" onClick={onToggle}>{open ? "Close" : "Open"}</button></td>
      </tr>
      {open ? (
        <tr className="a-detail"><td colSpan={6}>
          <dl className="a-dl">
            <dt>Sites</dt><dd>{l.sites}</dd>
            <dt>Data needed</dt><dd>{l.fields || "—"}</dd>
            <dt>How often</dt><dd>{l.frequency || "—"}</dd>
            <dt>Budget</dt><dd>{l.budget || "—"}</dd>
            <dt>Sent from</dt><dd>{l.page || "—"}</dd>
            {l.email_error ? <><dt>Email problem</dt><dd className="a-err-text">{l.email_error}</dd></> : null}
          </dl>
          <label className="f-row wide"><span className="f-label">Notes (only the team sees these)</span><textarea className="f-in" rows={3} value={notes} readOnly={!canEdit} onChange={e => setNotes(e.target.value)} /></label>
          <div className="a-actions">{canEdit ? <button className="a-btn primary sm" disabled={notes === l.notes} onClick={() => onNotes(notes)}>Save notes</button> : null}{canDelete ? <button className="a-btn danger sm" onClick={onDelete}>Delete lead</button> : null}</div>
        </td></tr>
      ) : null}
    </>
  );
}

/* ---------- Settings ---------- */
const TABS = [
  { key: "general", label: "General" },
  { key: "seo", label: "SEO and analytics" },
  { key: "scraper", label: "Scraper page template" },
  { key: "guide", label: "Guide page template" },
  { key: "email", label: "Email" },
];

export function SettingsScreen() {
  const c = useCan();
  const canView = c("settings.view"), canEdit = c("settings.edit"), canMail = c("mail.manage");
  const tabsAllowed = TABS.filter(t => (t.key === "email" ? canMail : canView));
  const { data, isLoading, error, refetch } = useGetSettingsQuery(undefined, { skip: !canView });
  const [save] = useSaveSettingsMutation();
  const [tab, setTab] = useState(canView ? "general" : "email");
  const toast = useToast();
  useEffect(() => { const t = new URLSearchParams(location.search).get("tab"); if (t && tabsAllowed.some(x => x.key === t)) setTab(t); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const { draft, setDraft, dirty, saving, save: doSave, reset } = useDraft<Settings>(data, d => save(d) as any, "Settings saved. The site is updated.");

  if (!tabsAllowed.length) return <Guard perm="settings.view">{null}</Guard>;
  const tabs = (
    <div className="a-tabs" role="tablist">{tabsAllowed.map(t => <button key={t.key} role="tab" aria-selected={tab === t.key} onClick={() => {
      if (t.key === tab) return;
      // The site settings tabs share one draft; the Email tab has its own form and save button.
      if (t.key === "email" && dirty) { toast("Save or discard your settings changes before opening the Email tab.", "err"); return; }
      if (tab === "email" && isDirty() && !confirm("Discard your unsaved email settings?")) return;
      setTab(t.key); history.replaceState(null, "", t.key === "general" ? location.pathname : `?tab=${t.key}`);
    }}>{t.label}</button>)}</div>
  );
  if (tab === "email") {
    return (
      <>
        <Header title="Settings" sub="Where free-pilot form submissions are emailed, and how." />
        {tabs}
        <MailSettingsPanel />
      </>
    );
  }
  if (isLoading || (!draft && !error)) return <Loading />;
  if (error || !draft) return <ErrorBox text={errorMessage(error)} retry={refetch} />;
  const setTpl = (k: "scraper" | "guide", v: any) => setDraft({ ...draft, templates: { ...draft.templates, [k]: v } });
  return (
    <>
      <Header title="Settings" sub="Site-wide text, SEO and the wording used on every scraper and guide page." />
      {tabs}
      <ReadOnlyNote text={canEdit ? "" : "Read only: your role can view settings but not change them."} />
      <ReadOnly value={!canEdit}>
        <Card>
          {tab === "general" ? <SchemaForm fields={settingsGeneralFields} value={draft} onChange={v => setDraft(v as Settings)} /> : null}
          {tab === "seo" ? <SchemaForm fields={settingsSeoFields} value={draft} onChange={v => setDraft(v as Settings)} /> : null}
          {tab === "scraper" ? <SchemaForm fields={scraperTemplateFields} value={draft.templates.scraper} onChange={v => setTpl("scraper", v)} /> : null}
          {tab === "guide" ? <SchemaForm fields={guideTemplateFields} value={draft.templates.guide} onChange={v => setTpl("guide", v)} /> : null}
        </Card>
      </ReadOnly>
      {canEdit ? <SaveBar dirty={dirty} saving={saving} onSave={doSave} onReset={reset} /> : null}
    </>
  );
}

/* ---------- Profile ---------- */
export function ProfileScreen() {
  const { data, isLoading, error, refetch } = useGetProfileQuery();
  const [save, { isLoading: saving }] = useSaveProfileMutation();
  const [name, setName] = useState(""), [avatar, setAvatar] = useState("");
  const toast = useToast();
  useEffect(() => { if (data) { setName(data.full_name); setAvatar(data.avatar_url); } }, [data]);
  if (isLoading) return <Loading />;
  if (error || !data) return <ErrorBox text={errorMessage(error)} retry={refetch} />;
  const dirty = name !== data.full_name || avatar !== data.avatar_url;
  return (
    <>
      <Header title="Your profile" sub={<>Signed in as <b>{data.email}</b> · role <span className="a-badge">{data.role}</span>{data.last_sign_in_at ? <> · last sign-in {timeAgo(data.last_sign_in_at)}</> : null}</>} />
      <div className="a-two">
        <Card title="Profile">
          <div className="pf-head">
            {avatar ? <img src={avatar} alt="" className="a-avatar lg" /> : <span className="a-avatar lg">{initials(name, data.email)}</span>}
            <div><b>{name || "Add your name"}</b><div className="a-muted">{data.email}</div></div>
          </div>
          <form className="f-grid" onSubmit={async e => {
            e.preventDefault();
            const r = await save({ full_name: name, avatar_url: avatar });
            toast("error" in r ? errorMessage(r.error) : "Profile saved.", "error" in r ? "err" : "ok");
          }}>
            <label className="f-row wide"><span className="f-label">Full name</span><input className="f-in" value={name} onChange={e => setName(e.target.value)} autoComplete="name" /></label>
            <div className="f-row wide"><span className="f-label">Photo</span><FieldInput f={{ name: "avatar", label: "Photo", type: "image" }} value={avatar} onChange={setAvatar} /></div>
            <div className="a-actions wide"><button className="a-btn primary" disabled={!dirty || saving}>{saving ? "Saving…" : "Save profile"}</button></div>
          </form>
        </Card>
        <div style={{ display: "grid", gap: 20, alignContent: "start" }}>
          <PasswordCard />
          <EmailCard current={data.email} pending={data.pending_email} onDone={refetch} />
        </div>
      </div>
    </>
  );
}

function PasswordCard() {
  const [pw, setPw] = useState(""), [pw2, setPw2] = useState(""), [busy, setBusy] = useState(false);
  const toast = useToast();
  return (
    <Card title="Change password">
      <form className="f-grid" onSubmit={async e => {
        e.preventDefault();
        if (pw.length < 10) { toast("Use at least 10 characters.", "err"); return; }
        if (pw !== pw2) { toast("The two passwords don't match.", "err"); return; }
        setBusy(true);
        const { error } = await browserClient().auth.updateUser({ password: pw });
        setBusy(false);
        if (error) toast(error.message, "err"); else { toast("Password changed."); setPw(""); setPw2(""); }
      }}>
        <label className="f-row wide"><span className="f-label">New password</span><input className="f-in" type="password" autoComplete="new-password" value={pw} onChange={e => setPw(e.target.value)} /></label>
        <label className="f-row wide"><span className="f-label">Repeat it</span><input className="f-in" type="password" autoComplete="new-password" value={pw2} onChange={e => setPw2(e.target.value)} /></label>
        <div className="a-actions wide"><button className="a-btn primary" disabled={busy || !pw}>{busy ? "Saving…" : "Change password"}</button></div>
      </form>
    </Card>
  );
}

function EmailCard({ current, pending, onDone }: { current: string; pending: string; onDone: () => void }) {
  const [email, setEmail] = useState(""), [busy, setBusy] = useState(false);
  const toast = useToast();
  return (
    <Card title="Sign-in email">
      {pending ? <p className="a-warn">Waiting for confirmation of <b>{pending}</b>. Open the link sent to that address.</p> : null}
      <form className="f-grid" onSubmit={async e => {
        e.preventDefault();
        setBusy(true);
        const { error } = await browserClient().auth.updateUser({ email: email.trim() }, { emailRedirectTo: `${location.origin}/auth/callback?next=/admin/profile` });
        setBusy(false);
        if (error) toast(error.message, "err"); else { toast("Check your inbox to confirm the new address."); setEmail(""); onDone(); }
      }}>
        <label className="f-row wide"><span className="f-label">New email</span><input className="f-in" type="email" required placeholder={current} value={email} onChange={e => setEmail(e.target.value)} /></label>
        <small className="f-help wide">You keep signing in with {current} until you confirm the new address.</small>
        <div className="a-actions wide"><button className="a-btn" disabled={busy || !email}>{busy ? "Sending…" : "Change email"}</button></div>
      </form>
    </Card>
  );
}
