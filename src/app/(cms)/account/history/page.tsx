import NextLink from "next/link";
import { ViewResult } from "@/components/account/Actions";
import { Card, Empty, Header, Status } from "@/components/admin/ui";
import { pageAccount, rows } from "@/lib/billing/account-data";
import { TX_LABELS, fmtCredits, money, stamp, type Payment, type Transaction, type Usage } from "@/lib/billing/types";
import { operationByKey } from "@/lib/scraplex-api/operations";

export const metadata = { title: "History" };
const SIZE = 25;

export default async function History({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const { supabase, userId } = await pageAccount();
  const page = Math.max(1, Math.trunc(Number((await searchParams).page)) || 1), from = (page - 1) * SIZE;
  const [tx, usage, payments] = await Promise.all([
    supabase.from("credit_transactions").select("*").eq("user_id", userId).order("id", { ascending: false }).range(from, from + SIZE).then(r => rows<Transaction>(r)),
    supabase.from("usage_logs").select("id, operation, cost, records, status, error, created_at").eq("user_id", userId).order("created_at", { ascending: false }).range(from, from + SIZE - 1).then(r => rows<Usage>(r)),
    supabase.from("payments").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(50).then(r => rows<Payment>(r)),
  ]);
  return (
    <>
      <Header title="History" />
      <Card title="API calls">
        {!usage.length ? <Empty>No calls here.</Empty> : (
          <table className="a-table">
            <thead><tr><th>When</th><th>Operation</th><th>Status</th><th>Credits</th><th></th></tr></thead>
            <tbody>{usage.map(u => <tr key={u.id}><td>{stamp(u.created_at)}</td><td>{operationByKey(u.operation)?.title || u.operation}{u.error ? <div className="a-muted">{u.error}</div> : null}</td>
              <td><Status value={u.status} /></td><td>{u.status === "failed" ? 0 : fmtCredits(u.cost)}{u.records != null && u.status !== "failed" ? <div className="a-muted">{u.records} record{u.records === 1 ? "" : "s"}</div> : null}</td><td className="a-right">{u.status === "success" ? <ViewResult id={u.id} /> : null}</td></tr>)}</tbody>
          </table>
        )}
      </Card>
      <Card title="Credits">
        {!tx.length ? <Empty>No credit activity here.</Empty> : (
          <table className="a-table">
            <thead><tr><th>When</th><th>What</th><th>Change</th><th>Balance</th></tr></thead>
            <tbody>{tx.slice(0, SIZE).map(t => <tr key={t.id}><td>{stamp(t.created_at)}</td><td>{TX_LABELS[t.type]}<div className="a-muted">{t.reason}</div></td><td>{t.amount > 0 ? "+" : ""}{fmtCredits(t.amount)}</td><td>{fmtCredits(t.balance_after)}</td></tr>)}</tbody>
          </table>
        )}
        <div className="a-actions" style={{ marginTop: 12 }}>
          {page > 1 ? <NextLink className="a-btn sm" href={`/account/history?page=${page - 1}`}>← Newer</NextLink> : null}
          {tx.length > SIZE ? <NextLink className="a-btn sm" href={`/account/history?page=${page + 1}`}>Older →</NextLink> : null}
        </div>
      </Card>
      <Card title="Payments">
        {!payments.length ? <Empty>No payments yet.</Empty> : (
          <table className="a-table">
            <thead><tr><th>When</th><th>Plan</th><th>Amount</th><th>Reference</th><th>Status</th></tr></thead>
            <tbody>{payments.map(p => <tr key={p.id}><td>{stamp(p.created_at)}</td><td>{p.plan_name}<div className="a-muted">{p.credits} credits</div></td><td>{money(p.amount, p.currency)}</td><td>{p.provider === "stripe" ? "Card (Stripe)" : p.reference}</td>
              <td><Status value={p.status} />{p.review_note ? <div className="a-muted">{p.review_note}</div> : null}</td></tr>)}</tbody>
          </table>
        )}
      </Card>
    </>
  );
}
