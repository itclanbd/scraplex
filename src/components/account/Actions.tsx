"use client";
/* The buttons and small forms on the account pages. */
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Modal, useToast } from "../admin/ui";
import { send } from "./api";
import { ResultView } from "./ResultView";
import { browserClient } from "@/lib/supabase/browser";
import { money, type Plan } from "@/lib/billing/types";

export function ActionButton({ path, label, confirmText, done }: { path: string; label: string; confirmText: string; done: string }) {
  const toast = useToast(), router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button type="button" className="a-btn sm danger" disabled={busy} onClick={async () => {
      if (!confirm(confirmText)) return;
      setBusy(true);
      const r = await send(path, "DELETE");
      setBusy(false);
      if (r.ok) toast(done); else toast(r.data.error!, "err");
      router.refresh();
    }}>{label}</button>
  );
}

/** Card payment through Stripe when it's set up. The manual way is used otherwise, and stays
    available next to it for as long as payment instructions are filled in. */
export function BuyButton({ plan, card, label, instructions }: { plan: Plan; card: boolean; label: string; instructions: string }) {
  const [leaving, setLeaving] = useState(false);
  const [open, setOpen] = useState(false);
  const [reference, setReference] = useState(""), [note, setNote] = useState(""), [busy, setBusy] = useState(false);
  const toast = useToast(), router = useRouter();
  return (
    <>
      {card ? (
        <div className="a-actions">
          <button type="button" className="a-btn primary" disabled={leaving} onClick={async () => {
            setLeaving(true);
            const r = await send<{ url?: string }>("checkout", "POST", { plan_id: plan.id });
            if (r.ok && r.data.url) { window.location.assign(r.data.url); return; }
            setLeaving(false); toast(r.data.error || "The payment couldn't be started.", "err");
          }}>{leaving ? "Opening Stripe…" : `${label} by card`}</button>
          {instructions ? <button type="button" className="a-btn ghost" onClick={() => setOpen(true)}>Pay another way</button> : null}
        </div>
      ) : <button type="button" className="a-btn primary" onClick={() => setOpen(true)}>{label}</button>}
      {open ? (
        <Modal title={`${label}: ${plan.name}`} onClose={() => setOpen(false)}>
          <p style={{ marginTop: 0 }}><b>{money(plan.price, plan.currency)}</b> for {plan.credits.toLocaleString("en")} credits and one {plan.billing_interval}.</p>
          <p className="a-warn ac-pre">{instructions || "Contact us to get the payment details."}</p>
          <form className="f-grid" onSubmit={async e => {
            e.preventDefault();
            setBusy(true);
            const r = await send("payments", "POST", { plan_id: plan.id, reference, note });
            setBusy(false);
            if (!r.ok) { toast(r.data.error!, "err"); return; }
            toast("Payment submitted. Credits are added once it's confirmed.");
            setOpen(false); router.push("/account"); router.refresh();
          }}>
            <label className="f-row wide"><span className="f-label">Transaction reference</span><input className="f-in" required minLength={3} maxLength={200} value={reference} onChange={e => setReference(e.target.value)} />
              <small className="f-help">The ID from your bank or payment app.</small></label>
            <label className="f-row wide"><span className="f-label">Note (optional)</span><textarea className="f-in" rows={2} maxLength={1000} value={note} onChange={e => setNote(e.target.value)} /></label>
            <div className="a-actions wide"><button className="a-btn primary" disabled={busy}>{busy ? "Sending…" : "I've paid"}</button></div>
          </form>
        </Modal>
      ) : null}
    </>
  );
}

export function ViewResult({ id }: { id: string }) {
  const [data, setData] = useState<{ operation: string; result: unknown } | null>(null);
  const toast = useToast();
  return (
    <>
      <button type="button" className="a-btn sm" onClick={async () => {
        const r = await send<{ operation: string; result: unknown }>(`usage/${id}`, "GET");
        if (r.ok) setData(r.data); else toast(r.data.error!, "err");
      }}>Results</button>
      {data ? <Modal title="Results" wide onClose={() => setData(null)}><ResultView result={data.result} name={data.operation} /></Modal> : null}
    </>
  );
}

export function SettingsForms({ name }: { name: string }) {
  const [full_name, setName] = useState(name), [password, setPassword] = useState("");
  const toast = useToast(), router = useRouter();
  return (
    <div className="a-two">
      <section className="a-card">
        <div className="a-card-head"><h2>Your name</h2></div>
        <form className="f-grid" onSubmit={async e => {
          e.preventDefault();
          const r = await send("profile", "PUT", { full_name });
          if (r.ok) { toast("Saved."); router.refresh(); } else toast(r.data.error!, "err");
        }}>
          <label className="f-row wide"><span className="f-label">Name</span><input className="f-in" maxLength={120} value={full_name} onChange={e => setName(e.target.value)} /></label>
          <div className="a-actions wide"><button className="a-btn primary">Save</button></div>
        </form>
      </section>
      <section className="a-card">
        <div className="a-card-head"><h2>Password</h2></div>
        <form className="f-grid" onSubmit={async e => {
          e.preventDefault();
          const { error } = await browserClient().auth.updateUser({ password });
          if (error) toast(error.message, "err"); else { toast("Password changed."); setPassword(""); }
        }}>
          <label className="f-row wide"><span className="f-label">New password</span><input className="f-in" type="password" required minLength={10} autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} /><small className="f-help">At least 10 characters.</small></label>
          <div className="a-actions wide"><button className="a-btn primary">Change password</button></div>
        </form>
      </section>
    </div>
  );
}
