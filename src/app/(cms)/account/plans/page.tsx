import { BuyButton } from "@/components/account/Actions";
import { Card, Empty, Header } from "@/components/admin/ui";
import { pageAccount, rows } from "@/lib/billing/account-data";
import { cardPaymentsOn } from "@/lib/billing/stripe-server";
import { money, subState, type Plan, type Subscription } from "@/lib/billing/types";

export const metadata = { title: "Plans" };

export default async function Plans() {
  const { supabase, userId } = await pageAccount();
  const [plans, sub, settings, card] = await Promise.all([
    supabase.from("plans").select("*").eq("active", true).order("sort").order("price").then(r => rows<Plan>(r)),
    supabase.from("subscriptions").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(1).then(r => rows<Subscription>(r)[0]),
    supabase.from("billing_settings").select("payment_instructions").eq("id", 1).then(r => rows<{ payment_instructions: string }>(r)[0]),
    cardPaymentsOn(),
  ]);
  const current = subState(sub) === "active" ? sub : null;
  return (
    <>
      <Header title="Plans" sub="Every purchase adds credits to your balance. Buying your current plan again also moves its end date forward; a different plan replaces it." />
      {!plans.length ? <Empty>No plans are on sale yet.</Empty> : (
        <div className="ac-plans">
          {plans.map(p => (
            <Card key={p.id} title={<>{p.name}{current?.plan_id === p.id ? <span className="a-badge s-published">your plan</span> : null}</>}>
              <p className="ac-price"><b>{money(p.price, p.currency)}</b> <span className="a-muted">per {p.billing_interval}</span></p>
              <p><b>{p.credits.toLocaleString("en")} credits</b></p>
              {p.description ? <p className="a-muted">{p.description}</p> : null}
              {p.features.length ? <ul>{p.features.map(f => <li key={f}>{f}</li>)}</ul> : null}
              <BuyButton plan={p} card={card && Number(p.price) > 0} instructions={settings?.payment_instructions || ""} label={!current ? "Subscribe" : current.plan_id === p.id ? "Renew" : "Switch to this plan"} />
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
