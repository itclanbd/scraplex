"use client";
import { useEffect, useState } from "react";
import { Card, Empty, Header, Modal, Status } from "../ui";
import { useCan, usePerms } from "../perms";
import { StripeSettings } from "./Stripe";
import { isAdminPerms } from "@/lib/permissions";
import { Load, useSend, type Owned } from "./billing-bits";
import { PaymentTable, SubscriptionTable, TxTable, UsageTable } from "./BillingTables";
import { fmtCredits, money, roundCredits, type OperationPrice, type Payment, type Plan, type ScraperCosting, type Subscription, type Transaction, type Usage } from "@/lib/billing/types";

interface Overview { customers: number; pending_payments: number; active_subscriptions: number; credits_outstanding: number; calls_24h: number; failures_24h: number; payment_instructions: string; signup_credits: number }
const TABS = ["Payments", "Subscriptions", "Plans", "Credit history", "Prices", "Stripe"] as const;

export function BillingScreen() {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Payments");
  const [status, setStatus] = useState("pending");
  const admin = isAdminPerms(usePerms());
  return (
    <>
      <Header title="Billing" sub="Payments, subscriptions, plans and credit prices." />
      <Load<Overview> path="overview">{o => (
        <div className="a-stats">
          <div className={"a-stat" + (o.pending_payments ? " hot" : "")}><b>{o.pending_payments}</b><span>payments to review</span></div>
          <div className="a-stat"><b>{o.active_subscriptions}</b><span>active subscriptions</span></div>
          <div className="a-stat"><b>{o.customers}</b><span>customers</span></div>
          <div className="a-stat"><b>{Number(o.credits_outstanding).toLocaleString("en")}</b><span>unspent credits</span></div>
        </div>
      )}</Load>
      <div className="a-tabs" role="tablist">{TABS.filter(t => t !== "Stripe" || admin).map(t => <button key={t} type="button" role="tab" aria-selected={t === tab} onClick={() => setTab(t)}>{t}</button>)}</div>
      {tab === "Payments" ? (
        <Card actions={<select className="f-in a-status-sel" aria-label="Status" value={status} onChange={e => setStatus(e.target.value)}>
          <option value="pending">Waiting for review</option><option value="confirmed">Confirmed</option><option value="rejected">Rejected</option><option value="">All</option>
        </select>}>
          <Load<(Payment & Owned)[]> path={`payments?status=${status}`} poll={60_000}>{list => <PaymentTable list={list} />}</Load>
        </Card>
      ) : tab === "Subscriptions" ? <Card><Load<(Subscription & Owned)[]> path="subscriptions">{list => <SubscriptionTable list={list} />}</Load></Card>
        : tab === "Plans" ? <Plans />
        : tab === "Credit history" ? <Card><Load<(Transaction & Owned)[]> path="transactions">{list => <TxTable list={list} />}</Load></Card>
        : tab === "Stripe" ? <StripeSettings />
        : <Prices />}
    </>
  );
}

function Plans() {
  const manage = useCan()("billing.manage");
  const [editing, setEditing] = useState<Plan | "new" | null>(null);
  return (
    <>
      <Card title="Plans" actions={manage ? <button className="a-btn primary sm" onClick={() => setEditing("new")}>New plan</button> : null}>
        <Load<Plan[]> path="plans">{plans => !plans.length ? <Empty>No plans yet. Customers can&apos;t buy anything until you add one.</Empty> : (
          <table className="a-table">
            <thead><tr><th>Plan</th><th>Price</th><th>Credits</th><th>On sale</th><th></th></tr></thead>
            <tbody>{plans.map(p => <tr key={p.id}><td><b>{p.name}</b><div className="a-muted">{p.description}</div></td><td>{money(p.price, p.currency)} / {p.billing_interval}</td><td>{p.credits.toLocaleString("en")}</td>
              <td><Status value={p.active ? "active" : "draft"} /></td><td className="a-right">{manage ? <button className="a-btn sm" onClick={() => setEditing(p)}>Edit</button> : null}</td></tr>)}</tbody>
          </table>
        )}</Load>
      </Card>
      {editing ? <PlanEditor plan={editing === "new" ? null : editing} onClose={() => setEditing(null)} /> : null}
      <Load<Overview> path="overview">{o => (
        <>
          <SignupCreditsForm initial={o.signup_credits ?? 10} />
          <InstructionsForm initial={o.payment_instructions} />
        </>
      )}</Load>
    </>
  );
}

function SignupCreditsForm({ initial }: { initial: number }) {
  const [value, setValue] = useState(String(initial));
  const manage = useCan()("billing.manage");
  const [send, busy] = useSend();
  useEffect(() => { setValue(String(initial)); }, [initial]);
  const dirty = value !== String(initial);
  return (
    <Card title="Welcome credits on registration">
      <p className="a-muted" style={{ marginTop: 0 }}>Default credits given once to each new customer upon registration. Set to 0 to disable.</p>
      <form className="a-actions" onSubmit={e => {
        e.preventDefault();
        if (manage && value !== "" && dirty) void send("PUT", "overview", { signup_credits: Number(value) }, "Registration credits saved.");
      }}>
        <label className="a-inline">
          <span>Credits</span>
          <input className="f-in a-num" type="number" min={0} step={0.001} aria-label="Welcome credits on registration" value={value} readOnly={!manage} onChange={e => setValue(e.target.value)} />
        </label>
        {manage ? <button className="a-btn primary" disabled={busy || !dirty || value === ""}>Save</button> : null}
      </form>
    </Card>
  );
}

function PlanEditor({ plan, onClose }: { plan: Plan | null; onClose: () => void }) {
  const [f, setF] = useState({
    name: plan?.name || "", description: plan?.description || "", price: String(plan?.price ?? ""), currency: plan?.currency || "USD",
    billing_interval: plan?.billing_interval || "month", credits: String(plan?.credits ?? ""), features: (plan?.features || []).join("\n"),
    active: plan?.active ?? true, sort: String(plan?.sort ?? 0),
  });
  const [send, busy] = useSend();
  const set = (p: Partial<typeof f>) => setF({ ...f, ...p });
  const text = (key: "name" | "description" | "price" | "currency" | "credits" | "sort", label: string, type = "text", cls = "") => (
    <label className={"f-row " + cls}><span className="f-label">{label}</span><input className="f-in" type={type} step={key === "price" ? "0.01" : undefined} value={f[key]} onChange={e => set({ [key]: e.target.value })} /></label>
  );
  return (
    <Modal title={plan ? `Edit ${plan.name}` : "New plan"} onClose={onClose}>
      <form className="f-grid" onSubmit={async e => {
        e.preventDefault();
        const body = { ...f, features: f.features.split("\n") };
        if (await send(plan ? "PUT" : "POST", plan ? `plans/${plan.id}` : "plans", body, "Plan saved.")) onClose();
      }}>
        {text("name", "Name", "text", "wide")}
        {text("description", "Short description", "text", "wide")}
        {text("price", "Price", "number")}
        {text("currency", "Currency")}
        <label className="f-row"><span className="f-label">Billed every</span><select className="f-in" value={f.billing_interval} onChange={e => set({ billing_interval: e.target.value as Plan["billing_interval"] })}><option value="month">Month</option><option value="year">Year</option></select></label>
        {text("credits", "Credits per purchase", "number")}
        <label className="f-row wide"><span className="f-label">Features (one per line)</span><textarea className="f-in" rows={4} value={f.features} onChange={e => set({ features: e.target.value })} /></label>
        {text("sort", "Order", "number")}
        <label className="f-check f-bool"><input type="checkbox" checked={f.active} onChange={e => set({ active: e.target.checked })} /> On sale</label>
        <div className="a-actions wide u-split">
          <button className="a-btn primary" disabled={busy}>Save plan</button>
          {plan ? <button type="button" className="a-btn danger" onClick={async () => { if (confirm(`Delete ${plan.name}?`) && await send("DELETE", `plans/${plan.id}`, undefined, "Plan deleted.")) onClose(); }}>Delete</button> : null}
        </div>
      </form>
    </Modal>
  );
}

function InstructionsForm({ initial }: { initial: string }) {
  const [text, setText] = useState(initial);
  const manage = useCan()("billing.manage");
  const [send, busy] = useSend();
  useEffect(() => { setText(initial); }, [initial]);
  return (
    <Card title="How customers pay">
      <p className="a-muted" style={{ marginTop: 0 }}>Shown when someone buys a plan: your bank or mobile wallet details, and what to use as the reference.</p>
      <textarea className="f-in" rows={5} maxLength={2000} aria-label="Payment instructions" value={text} readOnly={!manage} onChange={e => setText(e.target.value)} />
      {manage ? <div className="a-actions" style={{ marginTop: 10 }}><button className="a-btn primary" disabled={busy || text === initial} onClick={() => send("PUT", "overview", { payment_instructions: text })}>Save</button></div> : null}
    </Card>
  );
}

function Prices() {
  return (
    <>
      <Card title="Per-scraper record costing">
        <Load<{ default_cost_per_record: number; scrapers: ScraperCosting[] }> path="scrapers">{data => <ScraperPricingTable data={data} />}</Load>
      </Card>
      <Card title="Credits per operation">
        <p className="a-muted" style={{ marginTop: 0 }}>Synced automatically from each scraper&apos;s per-record rate when saved above, or adjust an individual operation here.</p>
        <Load<OperationPrice[]> path="operations">{ops => <table className="a-table">
          <thead><tr><th>Operation</th><th>Records / unit</th><th>Credits</th><th>Available</th><th></th></tr></thead>
          <tbody>{ops.map(o => <PriceRow key={o.key} op={o} />)}</tbody>
        </table>}</Load>
      </Card>
    </>
  );
}

function ScraperPricingTable({ data }: { data: { default_cost_per_record: number; scrapers: ScraperCosting[] } }) {
  const manage = useCan()("billing.manage");
  const [defRate, setDefRate] = useState(String(data.default_cost_per_record));
  const [showAll, setShowAll] = useState(false);
  const [send, busy] = useSend();
  useEffect(() => { setDefRate(String(data.default_cost_per_record)); }, [data.default_cost_per_record]);
  const list = showAll ? data.scrapers : data.scrapers.filter(s => s.run_on_platform);
  const shown = list.length ? list : data.scrapers;
  return (
    <>
      <div className="a-actions" style={{ marginBottom: 14, justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
        <label className="a-inline">
          <span>Default credits per record</span>
          <input className="f-in a-num" type="number" min={0} step={0.001} aria-label="Default credits per record" value={defRate} disabled={!manage} onChange={e => setDefRate(e.target.value)} />
          {manage ? <button type="button" className="a-btn sm" disabled={busy || defRate === "" || defRate === String(data.default_cost_per_record)} onClick={() => send("PUT", "scrapers", { default_cost_per_record: Number(defRate) }, "Default rate saved.")}>Save default</button> : null}
        </label>
        <label className="f-check">
          <input type="checkbox" checked={showAll} onChange={e => setShowAll(e.target.checked)} /> Show Apify scrapers too
        </label>
      </div>
      {!shown.length ? <Empty>No scrapers yet.</Empty> : (
        <table className="a-table">
          <thead><tr><th>Scraper</th><th>Credits / record</th><th>Record unit</th><th>100 records</th><th></th></tr></thead>
          <tbody>{shown.map(s => <ScraperPriceRow key={s.slug} scraper={s} defaultRate={data.default_cost_per_record} />)}</tbody>
        </table>
      )}
    </>
  );
}

function ScraperPriceRow({ scraper, defaultRate }: { scraper: ScraperCosting; defaultRate: number }) {
  const manage = useCan()("billing.manage");
  const initialCost = scraper.cost_per_record == null ? "" : String(scraper.cost_per_record);
  const [cost, setCost] = useState(initialCost);
  const [unit, setUnit] = useState(scraper.unit || "record");
  const [send, busy] = useSend();
  useEffect(() => {
    setCost(scraper.cost_per_record == null ? "" : String(scraper.cost_per_record));
    setUnit(scraper.unit || "record");
  }, [scraper.cost_per_record, scraper.unit]);
  const eff = cost === "" ? defaultRate : Number(cost);
  const dirty = cost !== initialCost || unit.trim() !== (scraper.unit || "record");
  return (
    <tr>
      <td>
        <b>{scraper.name}</b>{scraper.run_on_platform ? <> <span className="a-badge s-new">Try now</span></> : null}
        <div className="a-muted"><code>{scraper.slug}</code>{scraper.cost_per_record == null ? " · using default" : ""}</div>
      </td>
      <td><input className="f-in a-num" type="number" min={0} step={0.001} placeholder={String(defaultRate)} aria-label={`Credits per record for ${scraper.name}`} value={cost} disabled={!manage} onChange={e => setCost(e.target.value)} /></td>
      <td><input className="f-in" style={{ maxWidth: 130 }} type="text" maxLength={40} aria-label={`Record unit for ${scraper.name}`} value={unit} disabled={!manage} onChange={e => setUnit(e.target.value)} /></td>
      <td className="a-muted">{Number.isFinite(eff) ? `${fmtCredits(roundCredits(eff * 100))} credits` : "—"}</td>
      <td className="a-right">{manage ? <button className="a-btn sm" disabled={!dirty || busy} onClick={() => send("PUT", `scrapers/${scraper.slug}`, { cost_per_record: cost === "" ? null : Number(cost), unit: unit.trim() }, `${scraper.short_name || scraper.name} costing saved.`)}>Save</button> : null}</td>
    </tr>
  );
}

function PriceRow({ op }: { op: OperationPrice }) {
  const manage = useCan()("billing.manage");
  const [cost, setCost] = useState(String(op.cost_per_unit)), [enabled, setEnabled] = useState(op.enabled);
  const [send, busy] = useSend();
  useEffect(() => {
    setCost(String(op.cost_per_unit));
    setEnabled(op.enabled);
  }, [op.cost_per_unit, op.enabled]);
  const dirty = cost !== String(op.cost_per_unit) || enabled !== op.enabled;
  return (
    <tr>
      <td>{op.label}{op.scraper_slug ? <div className="a-muted"><code>{op.scraper_slug}</code></div> : null}</td>
      <td className="a-muted">{op.record_based === false ? "Fixed" : `${op.records_per_unit || 1} max`}</td>
      <td><input className="f-in a-num" type="number" min={0} step={0.001} aria-label={`Credits for ${op.label}`} value={cost} disabled={!manage} onChange={e => setCost(e.target.value)} /></td>
      <td><label className="f-check"><input type="checkbox" checked={enabled} disabled={!manage} onChange={e => setEnabled(e.target.checked)} /> On</label></td>
      <td className="a-right">{manage ? <button className="a-btn sm" disabled={!dirty || busy || cost === ""} onClick={() => send("PUT", `operations/${op.key}`, { cost_per_unit: Number(cost), enabled })}>Save</button> : null}</td>
    </tr>
  );
}

/* ---------- API status and logs ---------- */
interface ApiStatus { email: string; has_password: boolean; apis: { name: "product" | "seller"; url: string; healthy: boolean; signed_in: boolean; problem: string; blocked: string[]; captcha: string[] }[] }
const JOBS = [
  { job: "login_profiles", label: "Sign in Shopee profiles", apis: ["product", "seller"] },
  { job: "seller_scrape", label: "Scrape seller centre", apis: ["seller"] },
  { job: "seller_refresh", label: "Refresh seller data", apis: ["seller"] },
];

export function ApiScreen() {
  const [status, setStatus] = useState("");
  const manage = useCan()("billing.manage");
  const [send, busy] = useSend();
  return (
    <>
      <Header title="API" sub={<>Connection, maintenance and the latest calls. Addresses and the service login are set in the server&apos;s <code>SCRAPLEX_*</code> environment variables.</>} />
      <Load<ApiStatus> path="api-status">{s => (
        <>
          <p className="a-muted">Signs in as {s.email || "(SCRAPLEX_API_EMAIL not set)"}; password {s.has_password ? "set" : "not set"}.</p>
          <div className="a-two" style={{ marginBottom: 20 }}>
            {s.apis.map(a => (
              <Card key={a.name} title={<>{a.name === "product" ? "Product API" : "Seller centre API"} <Status value={a.signed_in ? "active" : "failed"} /></>}>
                <p className="a-muted" style={{ marginTop: 0 }}>{a.url || "no address"}</p>
                {a.problem ? <p className="a-error">{a.problem}</p> : null}
                {a.blocked.length ? <p>Blocked profiles: {a.blocked.join(", ")}</p> : a.signed_in ? <p>No blocked profiles.</p> : null}
                {a.captcha.length ? <p className="a-warn">Need a captcha solved: {a.captcha.join(", ")}</p> : null}
                {manage && a.signed_in ? <div className="a-actions">
                  {JOBS.filter(j => j.apis.includes(a.name)).flatMap(j => (["sg", "my"] as const).map(country => (
                    <button key={j.job + country} className="a-btn sm" disabled={busy} onClick={() => { if (confirm(`${j.label} (${country.toUpperCase()}) now?`)) void send("POST", "api-status", { job: j.job, api: a.name, country }, "Started. It runs on the API server."); }}>{j.label} ({country.toUpperCase()})</button>
                  )))}
                </div> : null}
              </Card>
            ))}
          </div>
        </>
      )}</Load>
      <Card title="Latest calls" actions={<select className="f-in a-status-sel" aria-label="Status" value={status} onChange={e => setStatus(e.target.value)}><option value="">All</option><option value="success">Succeeded</option><option value="failed">Failed</option><option value="pending">Running</option></select>}>
        <Load<(Usage & Owned)[]> path={`usage?status=${status}`} poll={30_000}>{list => <UsageTable list={list} />}</Load>
      </Card>
    </>
  );
}
