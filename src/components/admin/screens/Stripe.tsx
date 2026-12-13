"use client";
import { useState } from "react";
import { Card } from "../ui";
import { Load, useSend } from "./billing-bits";

interface View { enabled: boolean; ready: boolean; has_secret_key: boolean; has_webhook_secret: boolean; mode: "" | "test" | "live" }

export function StripeSettings() {
  return <Load<View> path="stripe">{v => <Form v={v} />}</Load>;
}

function Form({ v }: { v: View }) {
  const [enabled, setEnabled] = useState(v.enabled), [secret_key, setKey] = useState(""), [webhook_secret, setHook] = useState("");
  const [send, busy] = useSend();
  const hookUrl = typeof window === "undefined" ? "/api/stripe/webhook" : `${window.location.origin}/api/stripe/webhook`;
  const saved = (has: boolean) => (has ? "Saved. Leave blank to keep it." : "");
  return (
    <Card title={<>Card payments with Stripe {v.ready ? <span className="a-badge s-published">on{v.mode === "test" ? " (test mode)" : ""}</span> : <span className="a-badge s-draft">off</span>}</>}>
      <p className="a-muted" style={{ marginTop: 0 }}>While this is off, customers pay the manual way and you confirm each payment.</p>
      <ol>
        <li>In Stripe, open Developers &gt; Webhooks and add the endpoint <code>{hookUrl}</code>.</li>
        <li>Select the events <code>checkout.session.completed</code> and <code>checkout.session.async_payment_succeeded</code>.</li>
        <li>Copy the endpoint&apos;s signing secret and your secret API key into the fields below.</li>
      </ol>
      <form className="f-grid" onSubmit={async e => {
        e.preventDefault();
        if (await send("PUT", "stripe", { enabled, secret_key, webhook_secret }, "Stripe settings saved.")) { setKey(""); setHook(""); }
      }}>
        <label className="f-row wide"><span className="f-label">Secret key</span><input className="f-in" type="password" autoComplete="off" placeholder="sk_live_…" value={secret_key} onChange={e => setKey(e.target.value)} /><small className="f-help">{saved(v.has_secret_key)}</small></label>
        <label className="f-row wide"><span className="f-label">Webhook signing secret</span><input className="f-in" type="password" autoComplete="off" placeholder="whsec_…" value={webhook_secret} onChange={e => setHook(e.target.value)} /><small className="f-help">{saved(v.has_webhook_secret)}</small></label>
        <label className="f-check wide"><input type="checkbox" checked={enabled} onChange={e => setEnabled(e.target.checked)} /> Take card payments</label>
        <div className="a-actions wide"><button className="a-btn primary" disabled={busy}>Save</button></div>
      </form>
    </Card>
  );
}
