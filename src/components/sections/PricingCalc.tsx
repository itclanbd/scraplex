"use client";
import { useState } from "react";
import { SectionHead } from "../site/Html";
import { fmtNum } from "@/lib/util";

export interface CalcScraper { slug: string; cat: string; price: number; calc_label: string; compare_label: string; calc_tip: string }

const nice = (n: number) => { const p = Math.pow(10, Math.floor(Math.log10(n)) - 1); return Math.round(n / p) * p; };
const money = (c: number) => "$" + (c < 10 ? c.toFixed(2) : fmtNum(c));

export function PricingCalc({ d, scrapers, secProps }: { d: any; scrapers: CalcScraper[]; secProps: Record<string, string> }) {
  const [i, setI] = useState(0);
  const [range, setRange] = useState(667);
  if (!scrapers.length) return null;
  const s = scrapers[Math.min(i, scrapers.length - 1)];
  const rows = nice(Math.pow(10, 2 + (range / 1000) * 3)), cost = rows / 1000 * s.price;
  const max = rows / 1000 * Math.max(...scrapers.map(x => x.price), 0.01);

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
              {scrapers.map(x => {
                const c = rows / 1000 * x.price;
                return <div key={x.slug} className={`cmp cat-${x.cat}`}><span>{x.compare_label}</span><div className="bar"><i style={{ width: (c / max * 100) + "%" }}></i></div><b>{money(c)}</b></div>;
              })}
            </div>
          </div>
          <div className="calc-r">
            <span className="c-label" style={{ color: "inherit", opacity: 0.8 }}>{d.cost_label}</span>
            <div className="big-cost">{money(cost)}</div>
            <div className="receipt">
              <div><span>results</span><span>{fmtNum(rows)}</span></div>
              <div><span>rate</span><span>${s.price.toFixed(2)} / 1,000</span></div>
              <div><span>billed by</span><span>{d.billed_by}</span></div>
            </div>
            <small>{s.calc_tip}</small>
          </div>
        </div>
      </div>
    </section>
  );
}
