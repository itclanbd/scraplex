"use client";
import { useState } from "react";
import { SectionHead } from "../site/Html";
import { scraperCreditRate } from "@/lib/site";
import { fmtNum } from "@/lib/util";

export interface CalcScraper {
  slug: string; cat: string; price: number; unit?: string; run_on_platform?: boolean; cost_per_record?: number | null;
  calc_label: string; compare_label: string; calc_tip: string;
}

const nice = (n: number) => { const p = Math.pow(10, Math.floor(Math.log10(n)) - 1); return Math.round(n / p) * p; };
const money = (c: number) => "$" + (c < 10 ? c.toFixed(2) : fmtNum(c));
const credits = (c: number) => {
  const r = Math.round(c * 1000) / 1000;
  return `${r.toLocaleString("en-US", { maximumFractionDigits: 3 })} credit${r <= 1 ? "" : "s"}`;
};
const calcCost = (s: CalcScraper, rows: number) =>
  (s.run_on_platform ? Math.round(rows * scraperCreditRate({ ...s, run_on_platform: true }) * 1000) / 1000 : (rows / 1000) * s.price);

export function PricingCalc({ d, scrapers, secProps }: { d: any; scrapers: CalcScraper[]; secProps: Record<string, string> }) {
  const [i, setI] = useState(0);
  const [range, setRange] = useState(667);
  if (!scrapers.length) return null;
  const s = scrapers[Math.min(i, scrapers.length - 1)];
  const rows = nice(Math.pow(10, 2 + (range / 1000) * 3));
  const ours = !!s.run_on_platform;
  const cost = calcCost(s, rows);
  const peerList = scrapers.filter(x => !!x.run_on_platform === ours);
  const max = Math.max(...peerList.map(x => calcCost(x, rows)), 0.01);

  return (
    <section className="section" {...secProps}>
      <div className="wrap">
        <SectionHead eyebrow={d.eyebrow} title={d.title} lede={d.lede} />
        <div className="calc">
          <div className="calc-l">
            <div className="seg" role="group" aria-label="Scraper">
              {scrapers.map((x, k) => <button key={x.slug} type="button" aria-pressed={k === i} onClick={() => setI(k)}>{x.calc_label}</button>)}
            </div>
            <div className="range-wrap">
              <label htmlFor="calc-rows">{d.range_label} <output className="num">{fmtNum(rows)}</output></label>
              <input type="range" id="calc-rows" min={0} max={1000} value={range} onChange={e => setRange(+e.target.value)} />
              <div className="ticks"><span>100</span><span>1K</span><span>10K</span><span>100K</span></div>
            </div>
            <div className="compare">
              {peerList.map(x => {
                const c = calcCost(x, rows);
                return <div key={x.slug} className={`cmp cat-${x.cat}`}><span>{x.compare_label}</span><div className="bar"><i style={{ width: (c / max * 100) + "%" }}></i></div><b>{ours ? credits(c) : money(c)}</b></div>;
              })}
            </div>
          </div>
          <div className="calc-r">
            <span className="c-label" style={{ color: "inherit", opacity: 0.8 }}>{d.cost_label}</span>
            <div className="big-cost">{ours ? credits(cost) : money(cost)}</div>
            <div className="receipt">
              <div><span>results</span><span>{fmtNum(rows)}</span></div>
              <div><span>rate</span><span>{ours ? `${scraperCreditRate({ ...s, run_on_platform: true })} credit${scraperCreditRate({ ...s, run_on_platform: true }) <= 1 ? "" : "s"} / ${s.unit || "record"}` : `$${s.price.toFixed(2)} / 1,000`}</span></div>
              <div><span>billed by</span><span>{ours ? "Scraplex credits" : d.billed_by}</span></div>
            </div>
            <small>{s.calc_tip}</small>
          </div>
        </div>
      </div>
    </section>
  );
}
