"use client";
import NextLink from "next/link";
import { Empty, Status } from "../ui";
import { useCan } from "../perms";
import { useSend, type Owned } from "./billing-bits";
import { TX_LABELS, day, fmtCredits, money, stamp, subState, type Payment, type Subscription, type Transaction, type Usage } from "@/lib/billing/types";
import { operationByKey } from "@/lib/scraplex-api/operations";

/* Tables used both across all customers (with a Customer column) and on one customer's page. */
const owner = (r: Partial<Owned>) => r.user_id && r.email !== undefined;
const Who = ({ r }: { r: Partial<Owned> }) => <td><NextLink className="a-strong" href={`/admin/customers/${r.user_id}`}>{r.full_name || r.email}</NextLink><div className="a-muted">{r.email}</div></td>;

export function PaymentTable({ list }: { list: (Payment & Partial<Owned>)[] }) {
  const manage = useCan()("billing.manage");
  const [send, busy] = useSend();
  if (!list.length) return <Empty>No payments.</Empty>;
  const all = owner(list[0]);
  return (
    <table className="a-table">
      <thead><tr>{all ? <th>Customer</th> : null}<th>Plan</th><th>Amount</th><th>Reference</th><th>Status</th><th></th></tr></thead>
      <tbody>{list.map(p => (
        <tr key={p.id}>
          {all ? <Who r={p} /> : null}
          <td>{p.plan_name}<div className="a-muted">{p.credits} credits · {stamp(p.created_at)}</div></td>
          <td>{money(p.amount, p.currency)}</td>
          <td>{p.provider === "stripe" ? <span title={p.reference}>Stripe card …{p.reference.slice(-8)}</span> : p.reference}{p.note ? <div className="a-muted">{p.note}</div> : null}</td>
          <td><Status value={p.status} />{p.review_note ? <div className="a-muted">{p.review_note}</div> : null}</td>
          <td className="a-right">{manage && p.status === "pending" ? <div className="a-actions">
            <button className="a-btn sm primary" disabled={busy} onClick={() => { if (confirm(`Have you received ${money(p.amount, p.currency)}? This adds ${p.credits} credits.`)) void send("PUT", `payments/${p.id}`, { action: "confirm" }, "Payment confirmed and credits added."); }}>Confirm</button>
            <button className="a-btn sm danger" disabled={busy} onClick={() => { const note = prompt("Why is it rejected? The customer sees this."); if (note !== null) void send("PUT", `payments/${p.id}`, { action: "reject", note }, "Payment rejected."); }}>Reject</button>
          </div> : null}</td>
        </tr>
      ))}</tbody>
    </table>
  );
}

export function SubscriptionTable({ list }: { list: (Subscription & Partial<Owned>)[] }) {
  const manage = useCan()("billing.manage");
  const [send, busy] = useSend();
  if (!list.length) return <Empty>No subscriptions.</Empty>;
  const all = owner(list[0]);
  return (
    <table className="a-table">
      <thead><tr>{all ? <th>Customer</th> : null}<th>Plan</th><th>Period</th><th>Status</th><th></th></tr></thead>
      <tbody>{list.map(s => (
        <tr key={s.id}>
          {all ? <Who r={s} /> : null}
          <td>{s.plan_name}</td>
          <td>{day(s.starts_at)} to {day(s.ends_at)}</td>
          <td><Status value={subState(s)} /></td>
          <td className="a-right">{manage && s.status !== "replaced" ? <div className="a-actions">
            <button className="a-btn sm" disabled={busy} onClick={() => { const days = prompt("Extend by how many days?", "30"); if (days) void send("PUT", `subscriptions/${s.id}`, { action: "extend", days: Number(days) }, "Subscription extended."); }}>Extend</button>
            {s.status === "active" ? <button className="a-btn sm danger" disabled={busy} onClick={() => { if (confirm("Cancel this subscription? The credits stay.")) void send("PUT", `subscriptions/${s.id}`, { action: "cancel" }, "Subscription cancelled."); }}>Cancel</button> : null}
          </div> : null}</td>
        </tr>
      ))}</tbody>
    </table>
  );
}

export function TxTable({ list }: { list: (Transaction & Partial<Owned>)[] }) {
  if (!list.length) return <Empty>No credit activity.</Empty>;
  const all = owner(list[0]);
  return (
    <table className="a-table">
      <thead><tr>{all ? <th>Customer</th> : null}<th>When</th><th>What</th><th>Change</th><th>Balance</th></tr></thead>
      <tbody>{list.map(t => (
        <tr key={t.id}>
          {all ? <Who r={t} /> : null}
          <td>{stamp(t.created_at)}</td><td>{TX_LABELS[t.type]}<div className="a-muted">{t.reason}</div></td>
          <td>{t.amount > 0 ? "+" : ""}{fmtCredits(t.amount)}</td><td>{fmtCredits(t.balance_after)}</td>
        </tr>
      ))}</tbody>
    </table>
  );
}

export function UsageTable({ list }: { list: (Usage & Partial<Owned>)[] }) {
  if (!list.length) return <Empty>No API calls.</Empty>;
  const all = owner(list[0]);
  return (
    <table className="a-table">
      <thead><tr>{all ? <th>Customer</th> : null}<th>When</th><th>Operation</th><th>Input</th><th>Status</th><th>Credits</th></tr></thead>
      <tbody>{list.map(u => (
        <tr key={u.id}>
          {all ? <Who r={u} /> : null}
          <td>{stamp(u.created_at)}{u.duration_ms != null ? <div className="a-muted">{(u.duration_ms / 1000).toFixed(1)} s</div> : null}</td>
          <td>{operationByKey(u.operation)?.title || u.operation}</td>
          <td className="a-clip" title={JSON.stringify(u.params)}>{Object.values(u.params || {}).join(" · ")}</td>
          <td><Status value={u.status} />{u.error ? <div className="a-muted">{u.http_status && u.http_status >= 400 ? `${u.http_status}: ` : ""}{u.error}</div> : null}</td>
          <td>{u.status === "failed" ? 0 : fmtCredits(u.cost)}{u.records != null && u.status !== "failed" ? <div className="a-muted">{u.records} record{u.records === 1 ? "" : "s"}</div> : null}</td>
        </tr>
      ))}</tbody>
    </table>
  );
}
