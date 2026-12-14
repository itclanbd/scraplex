import NextLink from "next/link";
import { ActionButton } from "@/components/account/Actions";
import { Card, Empty, Header } from "@/components/admin/ui";
import { pageAccount, rows } from "@/lib/billing/account-data";
import { rpc } from "@/lib/billing/service";
import { fulfilReturn } from "@/lib/billing/stripe-server";
import { TX_LABELS, day, fmtCredits, money, stamp, subState, type Account, type Payment, type Subscription, type Transaction } from "@/lib/billing/types";
import { operationByKey } from "@/lib/scraplex-api/operations";

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ session_id?: string }> }) {
  const { supabase, userId, name } = await pageAccount();
  // Back from Stripe: credit it now, before the balance below is read.
  const session = (await searchParams).session_id;
  const paid = session ? await fulfilReturn(session, userId) : false;
  const mine = (t: string) => supabase.from(t).select("*").eq("user_id", userId);
  const [account, subs, tx, pending, stats] = await Promise.all([
    mine("credit_accounts").then(r => rows<Account>(r)[0]),
    mine("subscriptions").order("created_at", { ascending: false }).limit(1).then(r => rows<Subscription>(r)[0]),
    mine("credit_transactions").order("id", { ascending: false }).limit(8).then(r => rows<Transaction>(r)),
    mine("payments").eq("status", "pending").order("created_at", { ascending: false }).then(r => rows<Payment>(r)),
    rpc<{ operation: string; succeeded: number; failed: number; credits: number }[]>("usage_stats", { p_user: userId }),
  ]);
  const state = subState(subs);
  return (
    <>
      <Header title={`Hello${name ? ", " + name.split(" ")[0] : ""}`} sub="Your credits stay in your account even after a plan ends." actions={<NextLink className="a-btn primary" href="/account/run">Run a scraper</NextLink>} />
      {session ? <p className={paid ? "a-ok" : "a-warn"}>{paid ? "Payment received. Your credits have been added." : "Your payment is being checked. Credits appear here as soon as Stripe confirms it."}</p> : null}
      <div className="a-stats">
        <div className="a-stat hot"><b>{fmtCredits(account?.balance || 0)}</b><span>credits available</span></div>
        <div className="a-stat"><b>{fmtCredits(account?.purchased || 0)}</b><span>credits bought</span></div>
        <div className="a-stat"><b>{fmtCredits(account?.consumed || 0)}</b><span>credits used</span></div>
        <NextLink href="/account/plans" className="a-stat">
          <b>{state === "active" ? subs!.plan_name : "No plan"}</b>
          <span>{state === "active" ? `active until ${day(subs!.ends_at)}` : state === "none" ? "choose a plan" : `${subs!.plan_name} ${state === "cancelled" ? "was cancelled" : `ended ${day(subs!.ends_at)}`}`}</span>
        </NextLink>
      </div>
      {state === "active" ? <p><ActionButton path="subscription" label="Cancel subscription" confirmText="Cancel your subscription? Your credits stay in your account." done="Subscription cancelled. Your credits are still yours." /></p> : null}
      {pending.length ? (
        <Card title="Waiting for confirmation">
          <table className="a-table"><tbody>
            {pending.map(p => <tr key={p.id}><td><b>{p.plan_name}</b><div className="a-muted">Reference {p.reference} · {stamp(p.created_at)}</div></td><td>{money(p.amount, p.currency)}</td>
              <td className="a-right"><ActionButton path={`payments/${p.id}`} label="Withdraw" confirmText="Withdraw this payment?" done="Payment withdrawn." /></td></tr>)}
          </tbody></table>
        </Card>
      ) : null}
      <div className="a-two" style={{ marginTop: 20 }}>
        <Card title="Recent credit activity" actions={<NextLink className="a-btn sm ghost" href="/account/history">All history</NextLink>}>
          {!tx.length ? <Empty>Nothing yet. Buy a plan to get credits.</Empty> : (
            <table className="a-table"><tbody>
              {tx.map(t => <tr key={t.id}><td><b>{TX_LABELS[t.type]}</b><div className="a-muted">{t.reason} · {stamp(t.created_at)}</div></td>
                <td className="a-right">{t.amount > 0 ? "+" : ""}{fmtCredits(t.amount)}<div className="a-muted">balance {fmtCredits(t.balance_after)}</div></td></tr>)}
            </tbody></table>
          )}
        </Card>
        <Card title="Usage, last 30 days">
          {!stats.length ? <Empty>No API calls yet.</Empty> : (
            <table className="a-table">
              <thead><tr><th>Operation</th><th>Succeeded</th><th>Failed</th><th>Credits</th></tr></thead>
              <tbody>{stats.map(s => <tr key={s.operation}><td>{operationByKey(s.operation)?.title || s.operation}</td><td>{s.succeeded}</td><td>{s.failed}</td><td>{fmtCredits(s.credits)}</td></tr>)}</tbody>
            </table>
          )}
        </Card>
      </div>
    </>
  );
}
