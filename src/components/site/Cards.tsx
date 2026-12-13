import NextLink from "next/link";
import { Img } from "./Img";
import { SmartLink } from "./Btn";
import { priceLabel, runLink, unitLabel } from "@/lib/site";
import { fmtDate } from "@/lib/util";
import type { Guide, Scraper, Settings } from "@/lib/types";

export function Gsym({ s }: { s?: Scraper }) {
  return (
    <span className={`gsym icon cat-${s?.cat || ""}`} aria-hidden="true">
      {s?.icon_url ? <Img src={s.icon_url} alt="" width={44} height={44} /> : null}
    </span>
  );
}

export function GuideCard({ g, s }: { g: Guide; s?: Scraper }) {
  return (
    <NextLink className="gcard" href={`/guides/${g.slug}`}>
      <div className="gcard-top"><Gsym s={s} /><span className="g-meta"><span>{fmtDate(g.date)}</span><span>{g.read_time} read</span></span></div>
      <h3>{g.title}</h3>
      <p>{g.description}</p>
    </NextLink>
  );
}

/** Card on the scrapers list and the "Other scrapers" row. */
export function ScraperCard({ s, heading = "h3", cta }: { s: Scraper; heading?: "h2" | "h3"; cta: string }) {
  const H = heading;
  const text = [s.name, s.short, s.cat_name, ...s.field_groups.map(f => f.fields)].join(" ").toLowerCase();
  return (
    <NextLink className={`card cat-${s.cat}`} href={`/scrapers/${s.slug}`} data-cat={s.cat} data-text={text}>
      <div className="card-head">
        <span className="sym icon"><Img src={s.icon_url} alt="" width={60} height={60} /></span>
        <div><small>{s.cat_name}</small><H>{s.name}</H></div>
        <div className="price-tag">{priceLabel(s)}<span>{unitLabel(s)}</span></div>
      </div>
      <p>{s.short}</p>
      <div className="chips">{s.field_groups.map((g, i) => <span key={i} className="chip">{g.group}</span>)}</div>
      <span className="card-go">{cta}</span>
    </NextLink>
  );
}

/** Larger card on the home page catalog. */
export function ScraperHomeCard({ s, settings, see, apify }: { s: Scraper; settings: Settings; see: string; apify: string }) {
  const run = runLink(s, settings, apify);
  return (
    <article className={`card cat-${s.cat}`}>
      <div className="card-head">
        <span className="sym icon"><Img src={s.icon_url} alt="" width={60} height={60} /></span>
        <div><small>{s.cat_name}</small><h3>{s.name}</h3></div>
        <div className="price-tag">{priceLabel(s)}<span>{unitLabel(s)}</span></div>
      </div>
      <p>{s.short}</p>
      <div className="chips">{s.card_fields.map((f, i) => <span key={i} className="chip">{f}</span>)}</div>
      <div className="uses">{s.card_uses.map((u, i) => <div key={i} className="use"><b>{u.title}</b><span>{u.text}</span></div>)}</div>
      <div className="btn-row">
        <NextLink className="btn btn-ink btn-sm" href={`/scrapers/${s.slug}`}>{see}</NextLink>
        <SmartLink className="btn btn-sm" href={run.href} newTab={run.newTab}>{run.label}</SmartLink>
      </div>
    </article>
  );
}
