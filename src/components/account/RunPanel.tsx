"use client";
import { useRef, useState } from "react";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { Card, Empty } from "../admin/ui";
import { send } from "./api";
import { ResultView } from "./ResultView";
import { COUNTRY_LABELS, OPERATIONS } from "@/lib/scraplex-api/operations";
import { fmtCredits, roundCredits, type OperationPrice, type Usage } from "@/lib/billing/types";

export function RunPanel({ prices, balance: initial }: { prices: OperationPrice[]; balance: number }) {
  const ops = OPERATIONS.filter(o => prices.some(p => p.key === o.key && p.enabled));
  const [key, setKey] = useState(ops[0]?.key || "");
  const [values, setValues] = useState<Record<string, Record<string, string>>>({});
  const [balance, setBalance] = useState(initial);
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [usage, setUsage] = useState<Usage | null>(null);
  // Kept until the server answers, so pressing Run again after a lost connection can't charge twice.
  const pending = useRef<{ sig: string; key: string } | null>(null);
  const router = useRouter();
  const op = ops.find(o => o.key === key);
  if (!op) return <Empty>No operations are available right now.</Empty>;

  const input = Object.fromEntries(op.fields.map(f => [f.name, values[key]?.[f.name] ?? f.default ?? ""]));
  const parsed = op.parse(input);
  const opPrice = prices.find(p => p.key === key)!;
  const price = opPrice.cost_per_unit;
  const units = "units" in parsed ? parsed.units : Math.max(1, Math.trunc(Number(input.pages)) || 1);
  const cost = roundCredits(price * units);
  const rpu = opPrice.records_per_unit || 1;
  const isVariableRecords = opPrice.record_based !== false && rpu > 1;
  const perRecord = opPrice.cost_per_record ?? roundCredits(price / rpu);
  const recordUnit = opPrice.record_unit || "record";
  const set = (name: string, v: string) => setValues({ ...values, [key]: { ...input, [name]: v } });

  async function run(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if ("error" in parsed) { setError(parsed.error); return; }
    const sig = key + JSON.stringify(parsed.body);
    if (pending.current?.sig !== sig) pending.current = { sig, key: crypto.randomUUID() };
    setBusy(true); setError(""); setUsage(null);
    const r = await send<{ balance?: number; usage?: Usage }>("run", "POST", { operation: key, input, request_key: pending.current.key });
    setBusy(false);
    if (r.status !== 0 && r.status !== 504 && r.data.usage?.status !== "pending") pending.current = null;
    if (typeof r.data.balance === "number") setBalance(r.data.balance);
    if (!r.ok) setError(r.data.error + (r.data.usage?.status === "failed" && r.data.usage.cost ? " You weren't charged." : ""));
    else setUsage(r.data.usage!);
    router.refresh();
  }

  return (
    <>
      <div className="a-tabs" role="tablist">
        {ops.map(o => <button key={o.key} type="button" role="tab" aria-selected={o.key === key} disabled={busy} onClick={() => { setKey(o.key); setError(""); setUsage(null); }}>{o.title}</button>)}
      </div>
      <Card>
        <p className="a-muted" style={{ marginTop: 0 }}>{op.description}</p>
        <form className="f-grid" onSubmit={run} noValidate>
          {op.fields.map(f => (
            <label key={f.name} className={"f-row" + (f.type === "url" ? " wide" : "")}>
              <span className="f-label">{f.label}</span>
              {f.type === "country" ? (
                <select className="f-in" value={input[f.name]} onChange={e => set(f.name, e.target.value)}>
                  {Object.entries(COUNTRY_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              ) : <input className="f-in" type={f.type === "url" ? "url" : "text"} inputMode={f.type === "number" ? "numeric" : undefined} placeholder={f.placeholder} value={input[f.name]} onChange={e => set(f.name, e.target.value)} />}
              {f.help ? <small className="f-help">{f.help}</small> : null}
            </label>
          ))}
          <div className="wide ac-run">
            <span>
              {isVariableRecords ? (
                <><b>Estimated max: {fmtCredits(cost)} credit{cost === 1 ? "" : "s"}</b> <span className="a-muted">({fmtCredits(perRecord)} per {recordUnit} · up to {rpu * units} {recordUnit}s) · Balance: {fmtCredits(balance)}</span></>
              ) : (
                <><b>Cost: {fmtCredits(cost)} credit{cost === 1 ? "" : "s"}</b> <span className="a-muted">({fmtCredits(perRecord)} per {op.unit}) · Balance: {fmtCredits(balance)}</span></>
              )}
            </span>
            {balance < cost ? <NextLink className="a-btn primary" href="/account/plans">Get more credits</NextLink>
              : <button className="a-btn primary" disabled={busy}>{busy ? "Running…" : isVariableRecords ? `Run (up to ${fmtCredits(cost)} credit${cost === 1 ? "" : "s"})` : `Run for ${fmtCredits(cost)} credit${cost === 1 ? "" : "s"}`}</button>}
          </div>
        </form>
        {busy ? <p className="a-loading"><span className="a-spin" />This can take a few minutes. Keep the page open.</p> : null}
        {error ? <p className="a-error" role="alert" style={{ marginTop: 14 }}>{error}</p> : null}
      </Card>
      {usage ? (
        <Card title={`Results · ${fmtCredits(usage.cost)} credit${Number(usage.cost) === 1 ? "" : "s"} used${usage.records != null ? ` (${usage.records} record${usage.records === 1 ? "" : "s"})` : ""} · ${fmtCredits(balance)} left`}>
          <ResultView result={usage.result} name={usage.operation} />
        </Card>
      ) : null}
    </>
  );
}
