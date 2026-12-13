"use client";
import { useEffect, useRef, useState } from "react";
import NextLink from "next/link";
import { Card, Empty, Header, Status, timeAgo } from "../ui";
import { useCan } from "../perms";
import { Load, useSend } from "./billing-bits";
import { PaymentTable, SubscriptionTable, TxTable, UsageTable } from "./BillingTables";
import { day, tenths, type Account, type Payment, type Plan, type Subscription, type Transaction, type Usage } from "@/lib/billing/types";

interface Row { id: string; email: string; full_name: string; active: boolean; created_at: string; balance: number; email_verified: boolean | null }
interface Detail {
  profile: { id: string; email: string; full_name: string; active: boolean; is_customer: boolean; role: string; created_at: string; email_verified: boolean | null };
  account: Account; subscriptions: Subscription[]; payments: Payment[]; transactions: Transaction[]; usage: Usage[];
}

export function CustomersScreen() {
  return (
    <>
      <Header title="Customers" sub="People who signed up on the site." />
      <CustomerList />
    </>
  );
}

function VerifyEmail({ id, email }: { id: string; email: string }) {
  const [send, busy] = useSend();
  return <button type="button" className="a-btn sm" disabled={busy} onClick={() => {
    if (!confirm(`Mark ${email} as verified? They can then sign in without the confirmation email.`)) return;
    void send("PUT", `customers/${id}`, { verify_email: true }, "Email verified.");
  }}>Verify email</button>;
}

/** The searchable list of people who signed up. Shown under Customers and under Users. */
export function CustomerList({ title }: { title?: string }) {
  const manage = useCan()("billing.manage");
  const [q, setQ] = useState(""), [search, setSearch] = useState("");
  useEffect(() => { const t = setTimeout(() => setSearch(q.trim()), 300); return () => clearTimeout(t); }, [q]);
  return (
      <Card title={title}>
        <input className="f-in" type="search" placeholder="Search by name or email" aria-label="Search customers" value={q} onChange={e => setQ(e.target.value)} style={{ marginBottom: 14, maxWidth: 360 }} />
        <Load<Row[]> path={`customers?q=${encodeURIComponent(search)}`}>{list => !list.length ? <Empty>{search ? "No match." : "No customers yet."}</Empty> : (
          <table className="a-table">
            <thead><tr><th>Customer</th><th>Email</th><th>Balance</th><th>Status</th><th>Joined</th><th></th></tr></thead>
            <tbody>{list.map(c => (
              <tr key={c.id}>
                <td><NextLink className="a-strong" href={`/admin/customers/${c.id}`}>{c.full_name || c.email.split("@")[0]}</NextLink><div className="a-muted">{c.email}</div></td>
                <td>{c.email_verified === null ? <span className="a-muted">unknown</span> : <span className={"a-badge " + (c.email_verified ? "s-published" : "s-draft")}>{c.email_verified ? "verified" : "not verified"}</span>}</td>
                <td>{c.balance.toLocaleString("en")}</td>
                <td><Status value={c.active ? "active" : "suspended"} /></td>
                <td className="a-muted">{timeAgo(c.created_at)}</td>
                <td className="a-right">{manage && c.email_verified === false ? <><VerifyEmail id={c.id} email={c.email} /> </> : null}<NextLink className="a-btn sm" href={`/admin/customers/${c.id}`}>Open</NextLink></td>
              </tr>
            ))}</tbody>
          </table>
        )}</Load>
      </Card>
  );
}

export function CustomerScreen({ id }: { id: string }) {
  return <Load<Detail> path={`customers/${id}`}>{d => <CustomerDetail d={d} />}</Load>;
}

function CustomerDetail({ d }: { d: Detail }) {
  const manage = useCan()("billing.manage");
  const [send, busy] = useSend();
  const p = d.profile;
  return (
    <>
      <Header title={p.full_name || p.email} sub={<>{p.email} · joined {day(p.created_at)} {p.active ? null : <Status value="suspended" />} {p.email_verified === false ? <span className="a-badge s-draft">email not verified</span> : null}</>} back={{ href: "/admin/customers", label: "Customers" }}
        actions={manage && p.role === "none" ? <>{p.email_verified === false ? <VerifyEmail id={p.id} email={p.email} /> : null}<button className={"a-btn" + (p.active ? " danger" : "")} disabled={busy} onClick={() => {
          if (p.active && !confirm("Suspend this customer? They can't sign in or spend credits until restored.")) return;
          void send("PUT", `customers/${p.id}`, { active: !p.active }, p.active ? "Customer suspended." : "Customer restored.");
        }}>{p.active ? "Suspend" : "Restore"}</button></> : null} />
      <div className="a-stats">
        <div className="a-stat hot"><b>{d.account.balance.toLocaleString("en")}</b><span>credits available</span></div>
        <div className="a-stat"><b>{d.account.purchased.toLocaleString("en")}</b><span>bought</span></div>
        <div className="a-stat"><b>{d.account.consumed.toLocaleString("en")}</b><span>used</span></div>
      </div>
      {manage ? <div className="a-two" style={{ marginBottom: 20 }}><CreditForm id={p.id} /><SubscribeForm id={p.id} /></div> : null}
      <Card title="Subscriptions"><SubscriptionTable list={d.subscriptions} /></Card>
      <Card title="Payments"><PaymentTable list={d.payments} /></Card>
      <Card title="Credit history"><TxTable list={d.transactions} /></Card>
      <Card title="API calls"><UsageTable list={d.usage} /></Card>
    </>
  );
}

/** Same key while retrying the same thing (so it applies once); a new one when the input changes. */
function useRequestKey() {
  const last = useRef<{ sig: string; key: string } | null>(null);
  return {
    for(input: unknown[]) {
      const sig = JSON.stringify(input);
      if (last.current?.sig !== sig) last.current = { sig, key: crypto.randomUUID() };
      return last.current.key;
    },
    done() { last.current = null; },
  };
}

function CreditForm({ id }: { id: string }) {
  const [amount, setAmount] = useState(""), [reason, setReason] = useState("");
  const requestKey = useRequestKey();
  const [send, busy] = useSend();
  const submit = async (sign: 1 | -1) => {
    const n = sign * Math.abs(tenths(Number(amount)));
    if (await send("POST", `customers/${id}/credits`, { amount: n, reason, request_key: requestKey.for([n, reason]) }, n > 0 ? "Credits added." : "Credits removed.")) { setAmount(""); setReason(""); requestKey.done(); }
  };
  const ready = !busy && tenths(Number(amount)) > 0 && reason.trim().length >= 3;
  return (
    <Card title="Add or remove credits">
      <form className="f-grid" onSubmit={e => e.preventDefault()}>
        <label className="f-row"><span className="f-label">Credits</span><input className="f-in" type="number" min={0.1} step={0.1} value={amount} onChange={e => setAmount(e.target.value)} /></label>
        <label className="f-row"><span className="f-label">Reason</span><input className="f-in" maxLength={500} value={reason} onChange={e => setReason(e.target.value)} /></label>
        <div className="a-actions wide">
          <button type="button" className="a-btn primary" disabled={!ready} onClick={() => submit(1)}>Add</button>
          <button type="button" className="a-btn danger" disabled={!ready} onClick={() => submit(-1)}>Remove</button>
        </div>
      </form>
    </Card>
  );
}

function SubscribeForm({ id }: { id: string }) {
  const [plan, setPlan] = useState(""), [grant, setGrant] = useState(true);
  const requestKey = useRequestKey();
  const [send, busy] = useSend();
  return (
    <Card title="Activate a plan">
      <Load<Plan[]> path="plans">{plans => (
        <form className="f-grid" onSubmit={async e => {
          e.preventDefault();
          if (await send("POST", `customers/${id}/subscribe`, { plan_id: plan, grant, request_key: requestKey.for([plan, grant]) }, "Plan activated.")) { setPlan(""); requestKey.done(); }
        }}>
          <label className="f-row wide"><span className="f-label">Plan</span>
            <select className="f-in" required value={plan} onChange={e => setPlan(e.target.value)}>
              <option value="">Choose…</option>
              {plans.map(p => <option key={p.id} value={p.id}>{p.name} ({p.credits} credits, per {p.billing_interval})</option>)}
            </select>
          </label>
          <label className="f-check wide"><input type="checkbox" checked={grant} onChange={e => setGrant(e.target.checked)} /> Add the plan&apos;s credits</label>
          <div className="a-actions wide"><button className="a-btn primary" disabled={busy || !plan}>Activate</button></div>
        </form>
      )}</Load>
    </Card>
  );
}
