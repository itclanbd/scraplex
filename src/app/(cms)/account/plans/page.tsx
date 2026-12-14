import { BuyButton } from "@/components/account/Actions";
import { Card, Empty, Header } from "@/components/admin/ui";
import { pageAccount, rows } from "@/lib/billing/account-data";
import { cardPaymentsOn } from "@/lib/billing/stripe-server";
import { fmtCredits, money, roundCredits, subState, type Plan, type Subscription } from "@/lib/billing/types";

export const metadata = { title: "Plans" };

function formatFeature(f: string, credits: number, shopeeRate: number | null) {
  let out = f.replace(/\{credits\}/g, fmtCredits(credits));
  if (shopeeRate && shopeeRate > 0) {
    const per60 = roundCredits(60 * shopeeRate);
    const maxRecords = Math.floor(credits / shopeeRate);
    out = out
      .replace(/\{rate\}/g, String(shopeeRate))
      .replace(/\{records\}/g, maxRecords.toLocaleString("en"));
    if (/^Up to [\d,]+ products$/.test(out)) return `Up to ${maxRecords.toLocaleString("en")} products`;
    if (/^A single product lookup costs [\d.]+ credits?$/.test(out)) return `A single product lookup costs ${fmtCredits(shopeeRate)} credit${shopeeRate <= 1 ? "" : "s"}`;
    if (/^A category page \(60 products\) costs [\d.]+ credits?$/.test(out)) return `A category page (60 products) costs ${fmtCredits(per60)} credit${per60 <= 1 ? "" : "s"}`;
  }
  return out;
}

export default async function Plans() {
  const { supabase, userId } = await pageAccount();
  const [plans, sub, settings, card, platformScrapers] = await Promise.all([
    supabase.from("plans").select("*").eq("active", true).order("sort").order("price").then(r => rows<Plan>(r)),
    supabase.from("subscriptions").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(1).then(r => rows<Subscription>(r)[0]),
    supabase.from("billing_settings").select("*").eq("id", 1).then(r => rows<{ payment_instructions: string; default_cost_per_record?: number }>(r)[0]),
    cardPaymentsOn(),
    supabase.from("scrapers").select("slug, name, short_name, unit, cost_per_record").eq("status", "published").eq("run_on_platform", true).order("sort")
      .then(r => (r.error ? [] : (r.data || []) as { slug: string; name: string; short_name: string; unit: string; cost_per_record: number | null }[])),
  ]);
  const defRate = Number(settings?.default_cost_per_record ?? 0.1);
  const rates = platformScrapers.map(s => ({
    ...s,
    rate: s.cost_per_record != null ? Number(s.cost_per_record) : defRate,
  }));
  const shopeeRate = rates.find(r => r.slug === "shopee-scraper")?.rate ?? rates[0]?.rate ?? null;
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
              {rates.filter(r => r.rate > 0).length ? (
                <p className="a-muted" style={{ marginTop: -6 }}>
                  {rates.filter(r => r.rate > 0).map((r, i) => (
                    <span key={r.slug}>{i > 0 ? " · " : ""}Up to {Math.floor(p.credits / r.rate).toLocaleString("en")} {r.short_name || r.name} {r.unit || "record"}s ({r.rate} credit{r.rate <= 1 ? "" : "s"}/{r.unit || "record"})</span>
                  ))}
                </p>
              ) : null}
              {p.description ? <p className="a-muted">{p.description}</p> : null}
              {p.features.length ? <ul>{p.features.map(f => <li key={f}>{formatFeature(f, p.credits, shopeeRate)}</li>)}</ul> : null}
              <BuyButton plan={p} card={card && Number(p.price) > 0} instructions={settings?.payment_instructions || ""} label={!current ? "Subscribe" : current.plan_id === p.id ? "Renew" : "Switch to this plan"} />
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
