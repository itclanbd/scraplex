/* Renders a page's sections. Each section type maps to one component; editors add, reorder and edit them in the CMS. */
import NextLink from "next/link";
import { Lex } from "../site/Lex";
import { Btn, BtnRow } from "../site/Btn";
import { Hl, RawHtml, SectionHead } from "../site/Html";
import { Img } from "../site/Img";
import { GuideCard, Gsym, ScraperCard, ScraperHomeCard } from "../site/Cards";
import { HomeHero } from "./HomeHero";
import { DemoConsole } from "./DemoConsole";
import { Markets } from "./Markets";
import { PricingCalc } from "./PricingCalc";
import { PipeAnimator } from "./PipeAnimator";
import { FaqChat } from "./FaqChat";
import { QuoteForm } from "./QuoteForm";
import { GuideFilter, ScraperFilter } from "./Filters";
import { fmtDate, fmtNum } from "@/lib/util";
import { priceLabel, unitLabel } from "@/lib/site";
import type { Link, QA, Section, SiteData } from "@/lib/types";

type P = { s: Section; d: any; site: SiteData; secProps: Record<string, string> };

const list = <T,>(v: T[] | undefined | null) => (Array.isArray(v) ? v : []);

export function CtaBand({ title, text, buttons }: { title: string; text: string; buttons: Link[] }) {
  return (
    <section className="band">
      <div className="wrap">
        <Lex className="lex-float" />
        <div><h2>{title}</h2><p>{text}</p></div>
        <BtnRow links={buttons} />
      </div>
    </section>
  );
}

export function FaqList({ items, name }: { items: QA[]; name: string }) {
  return (
    <div className="faq-list">
      {items.map((f, i) => <details key={i} name={name}><summary>{f.q}</summary><p>{f.a}</p></details>)}
    </div>
  );
}

function PageHero({ d, secProps }: P) {
  const ledger = list(d.ledger);
  const copy = (
    <>
      <div className="hero-talk">
        <Lex className="lex-float" />
        <div className="say" data-r="hero-say">{d.say}</div>
      </div>
      <Hl as="h1" text={d.title} />
      {list<string>(d.ledes).map((t, i) => <p key={i} className="lede">{t}</p>)}
      <BtnRow links={d.buttons} />
      {list(d.stats).length ? <div className="hero-stats">{list<string>(d.stats).map((t, i) => <Hl key={i} text={t} bold />)}</div> : null}
    </>
  );
  return (
    <section className="page-hero" style={d.flat ? { borderBottom: 0 } : undefined} {...secProps}>
      {ledger.length ? (
        <div className="wrap about-hero">
          <div style={{ display: "grid", gap: 22, minWidth: 0 }}>{copy}</div>
          <div className="ledger">
            <div className="ledger-top"><Lex /><span>{d.ledger_caption}</span></div>
            <dl>{ledger.map((r: any, i: number) => <div key={i}><dt>{r.label}</dt><dd className={r.mono ? "mono" : undefined}>{r.value}</dd></div>)}</dl>
          </div>
        </div>
      ) : (
        <div className="wrap" style={d.flat ? { justifyItems: "start" } : undefined}>{copy}</div>
      )}
    </section>
  );
}

function Plain({ secProps, children }: { secProps: Record<string, string>; children: React.ReactNode }) {
  return <section className="section" {...secProps}><div className="wrap">{children}</div></section>;
}

const demoScrapers = (site: SiteData) =>
  site.scrapers.map(s => ({ slug: s.slug, name: s.name, short_name: s.short_name, cat: s.cat, price: s.price, unit: s.unit, run_on_platform: s.run_on_platform, cost_per_record: s.cost_per_record, icon_url: s.icon_url, demo: s.demo }));

const RENDER: Record<string, (p: P) => React.ReactNode> = {
  home_hero: ({ d, secProps }) => <HomeHero d={d} secProps={secProps} />,
  page_hero: PageHero,

  demo_studio: ({ d, site, secProps }) => (
    <Plain secProps={secProps}>
      <SectionHead eyebrow={d.eyebrow} title={d.title} lede={d.lede} />
      <DemoConsole scrapers={demoScrapers(site)} picker={{ note: d.note }} autoAdvance />
    </Plain>
  ),

  scraper_catalog: ({ d, site, secProps }) => (
    <Plain secProps={secProps}>
      <SectionHead eyebrow={d.eyebrow} title={d.title} lede={d.lede} />
      <div className="cards cards-3">
        {site.scrapers.map(s => <ScraperHomeCard key={s.slug} s={s} settings={site.settings} see={d.see_label} apify={d.apify_label} />)}
        <RequestBox title={d.request_title} text={d.request_text} button={d.request_button} />
      </div>
    </Plain>
  ),

  scraper_browser: ({ d, site, secProps }) => (
    <>
      <section className="page-hero" {...secProps}>
        <div className="wrap">
          <div className="hero-talk"><Lex className="lex-float" /><div className="say" data-r="hero-say">{d.say}</div></div>
          <Hl as="h1" text={d.title} />
          <p className="lede">{d.lede}</p>
          <ScraperFilter placeholder={d.search_placeholder} categories={list(d.categories)} requestTitle={d.request_title} emptyTitle={d.empty_title} />
        </div>
      </section>
      <section className="section" style={{ borderBottom: 0, paddingBlock: "48px 88px" }}>
        <div className="wrap">
          <div className="cards" data-s-list>{site.scrapers.map(s => <ScraperCard key={s.slug} s={s} heading="h2" cta={site.settings.templates.scraper.card_cta} />)}</div>
          <RequestBox title={d.request_title} text={d.request_text} button={d.request_button} titleAttr />
        </div>
      </section>
    </>
  ),

  guide_browser: ({ d, site, secProps }) => {
    const [feat, ...rest] = site.guides;
    const sc = (slug: string) => site.scrapers.find(s => s.slug === slug);
    const fs = feat ? sc(feat.scraper_slug) : undefined;
    return (
      <>
        <section className="page-hero" {...secProps}>
          <div className="wrap">
            <div className="hero-talk"><Lex className="lex-float" /><div className="say" data-r="hero-say">{d.say}</div></div>
            <Hl as="h1" text={d.title} />
            <p className="lede">{d.lede}</p>
            <GuideFilter groups={list(d.groups)} />
          </div>
        </section>
        <section className="section" style={{ borderBottom: 0, paddingBlock: "48px 88px" }}>
          <div className="wrap">
            {feat ? (
              <NextLink className="g-feature" href={`/guides/${feat.slug}`} data-g={fs?.guide_group || ""}>
                <div className="g-feature-main">
                  <span className="eyebrow">{d.feature_label}</span>
                  <h2>{feat.title}</h2>
                  <p className="muted">{feat.description}</p>
                  <span className="g-meta"><span>{fmtDate(feat.date)}</span><span>{feat.read_time} read</span></span>
                  <span className="btn btn-ink btn-sm" style={{ justifySelf: "start" }}>{d.feature_button}</span>
                </div>
                <div className="g-feature-side">
                  <div className="box-head"><Gsym s={fs} /><div><b>{fs?.name}</b>{fs ? <div className="g-meta">{priceLabel(fs)} {unitLabel(fs)}</div> : null}</div></div>
                  <div className="msg"><Lex /><div className="bub"><b>{d.answer_label}</b> {shortAnswer(feat.answer)}</div></div>
                </div>
              </NextLink>
            ) : null}
            <div className="g-list">
              {rest.map(g => {
                const s = sc(g.scraper_slug);
                return (
                  <NextLink key={g.slug} className="g-row" href={`/guides/${g.slug}`} data-g={s?.guide_group || ""}>
                    <Gsym s={s} />
                    <span><span className="g-meta"><span>{fmtDate(g.date)}</span><span>{g.read_time} read</span>{s ? <span>{s.name}</span> : null}</span><h3>{g.title}</h3><p>{g.description}</p></span>
                    <span className="g-go">{d.read_label}</span>
                  </NextLink>
                );
              })}
            </div>
            <p className="g-empty" data-g-empty="" hidden dangerouslySetInnerHTML={{ __html: d.empty_text || "" }} />
          </div>
        </section>
      </>
    );
  },

  markets: ({ d, secProps }) => <Markets d={d} secProps={secProps} />,

  pricing_calc: ({ d, site, secProps }) => (
    <PricingCalc d={d} secProps={secProps}
      scrapers={site.scrapers.map(s => ({
        slug: s.slug, cat: s.cat, price: s.price, unit: s.unit, run_on_platform: s.run_on_platform, cost_per_record: s.cost_per_record,
        calc_label: s.calc_label || s.short_name, compare_label: s.compare_label || s.short_name,
        calc_tip: s.calc_tip || (s.run_on_platform ? "Billed per record returned. Failed or empty runs are refunded." : ""),
      }))} />
  ),

  pipeline: ({ d, secProps }) => (
    <Plain secProps={secProps}>
      <SectionHead eyebrow={d.eyebrow} title={d.title} lede={d.lede} />
      <PipeAnimator>
        <div className="pipe-col">
          <span className="c-label">{d.in_label}</span>
          {list<any>(d.inputs).map((n, i) => <div key={i} className="node"><i>{n.icon}</i>{n.label}</div>)}
        </div>
        <div className="flow" aria-hidden="true"><i></i><i></i><i></i></div>
        <div className="engine"><Lex className="working" /><b>{d.engine_title}</b><small>{d.engine_sub}</small></div>
        <div className="flow" aria-hidden="true"><i></i><i></i><i></i></div>
        <div className="pipe-col out">
          <span className="c-label">{d.out_label}</span>
          {list<any>(d.outputs).map((n, i) => <div key={i} className="node"><i>{n.icon}</i>{n.label}</div>)}
        </div>
      </PipeAnimator>
      {list(d.chips).length || list(d.buttons).length ? (
        <div className="custom-teaser">
          <div className="chips">{list<string>(d.chips).map((c, i) => <span key={i} className="chip">{c}</span>)}</div>
          <BtnRow links={d.buttons} />
        </div>
      ) : null}
    </Plain>
  ),

  guides_teaser: ({ d, site, secProps }) => (
    <Plain secProps={secProps}>
      <SectionHead eyebrow={d.eyebrow} title={d.title} lede={d.lede} />
      <div className="guide-cards">{site.guides.slice(0, Number(d.count) || 3).map(g => <GuideCard key={g.slug} g={g} s={site.scrapers.find(s => s.slug === g.scraper_slug)} />)}</div>
      {d.button?.label ? <div style={{ marginTop: 24 }}><Btn link={d.button} /></div> : null}
    </Plain>
  ),

  faq_chat: ({ d, secProps }) => <FaqChat d={d} secProps={secProps} />,

  faq: ({ s, d, secProps }) => (
    <Plain secProps={secProps}>
      <SectionHead eyebrow={d.eyebrow} title={d.title} />
      <div className="faq-wrap">
        <FaqList items={list(d.items)} name={`faq-${s.id}`} />
        {d.aside_text || d.aside2_text ? (
          <aside className="faq-aside">
            {d.aside_text ? (
              <div className="box hl">
                <div className="msg"><Lex /><div className="bub">{d.aside_text}</div></div>
                <Btn link={d.aside_button} small />
              </div>
            ) : null}
            {d.aside2_text ? (
              <div className="box">
                {d.aside2_label ? <span className="c-label">{d.aside2_label}</span> : null}
                <p className="muted">{d.aside2_text}</p>
                <Btn link={d.aside2_button} small />
              </div>
            ) : null}
          </aside>
        ) : null}
      </div>
    </Plain>
  ),

  steps: ({ d, secProps }) => (
    <Plain secProps={secProps}>
      <SectionHead eyebrow={d.eyebrow} title={d.title} lede={d.lede} />
      <div className="steps" style={{ marginTop: 0 }}>
        {list<any>(d.items).map((x, i) => <div key={i} className="step"><span className="step-n">{String(i + 1).padStart(2, "0")}</span><h3>{x.title}</h3><p>{x.text}</p></div>)}
      </div>
    </Plain>
  ),

  deliver: ({ d, secProps }) => (
    <Plain secProps={secProps}>
      <SectionHead eyebrow={d.eyebrow} title={d.title} lede={d.lede} />
      <div className="deliver">{list<any>(d.items).map((x, i) => <div key={i} className="dl"><i>{x.icon}</i><div><b>{x.title}</b><span>{x.text}</span></div></div>)}</div>
      {list(d.chips).length ? (
        <div style={{ marginTop: 28, display: "grid", gap: 12 }}>
          {d.chips_label ? <span className="c-label">{d.chips_label}</span> : null}
          <div className="chips">{list<string>(d.chips).map((c, i) => <span key={i} className="chip">{c}</span>)}</div>
        </div>
      ) : null}
    </Plain>
  ),

  quote_form: ({ d, secProps }) => <QuoteForm d={d} secProps={secProps} />,

  stats: ({ d, secProps }) => (
    <Plain secProps={secProps}>
      <SectionHead eyebrow={d.eyebrow} title={d.title} lede={d.lede} />
      <div className="stats">
        {list<any>(d.items).map((x, i) => <div key={i} className="stat"><b data-count={x.value} data-suffix={x.suffix}>{fmtNum(Number(x.value) || 0)}{x.suffix}</b><span>{x.label}</span></div>)}
      </div>
    </Plain>
  ),

  skills: ({ d, secProps }) => (
    <Plain secProps={secProps}>
      <SectionHead eyebrow={d.eyebrow} title={d.title} lede={d.lede} />
      <div className="skills">
        {list<any>(d.items).map((x, i) => (
          <div key={i} className="skill">
            <div className="skill-top"><b>{x.name}</b><span>{x.value}%</span></div>
            <div className="skill-bar" role="img" aria-label={`${x.name}: ${x.value}%`}><i style={{ ["--w" as any]: `${x.value}%` }}></i></div>
            <p>{x.text}</p>
          </div>
        ))}
      </div>
    </Plain>
  ),

  values: ({ d, secProps }) => (
    <Plain secProps={secProps}>
      <SectionHead eyebrow={d.eyebrow} title={d.title} lede={d.lede} />
      <div className="values">
        {list<any>(d.items).map((x, i) => <div key={i} className="value"><span className="value-ic">{x.num}</span><h3>{x.title}</h3><p><em>{x.tag}</em> {x.text}</p></div>)}
      </div>
    </Plain>
  ),

  two_paths: ({ d, secProps }) => (
    <Plain secProps={secProps}>
      <SectionHead eyebrow={d.eyebrow} title={d.title} lede={d.lede} />
      <div className="paths2">
        {list<any>(d.boxes).map((b, i) => (
          <div key={i} className={"box" + (b.highlight ? " hl" : "")}>
            <h3>{b.title}</h3>
            <div className="box-price">{b.price}<span>{b.price_note}</span></div>
            <ul>{list<string>(b.bullets).map((t, k) => <li key={k}>{t}</li>)}</ul>
            <Btn link={b.button} small />
          </div>
        ))}
      </div>
    </Plain>
  ),

  rich_text: ({ d, secProps }) => (
    <Plain secProps={secProps}>
      <SectionHead eyebrow={d.eyebrow} title={d.title} lede={d.lede} />
      <RawHtml className="prose cms-prose" html={d.html} />
    </Plain>
  ),

  image_text: ({ d, secProps }) => (
    <Plain secProps={secProps}>
      <div className={"img-text" + (d.reverse ? " rev" : "")}>
        <div className="img-text-copy">
          <SectionHead eyebrow={d.eyebrow} title={d.title} lede={d.lede} style={{ marginBottom: 0 }} />
          <RawHtml className="prose cms-prose" html={d.html} />
          <BtnRow links={d.buttons} />
        </div>
        {d.image ? <div className="img-text-media"><Img src={d.image} alt={d.image_alt || ""} width={960} height={720} sizes="(max-width: 900px) 100vw, 560px" /></div> : null}
      </div>
    </Plain>
  ),

  cta_band: ({ d, site }) => {
    const b = d.use_default ? site.settings.band : d;
    return <CtaBand title={b.title} text={b.text} buttons={list(b.buttons)} />;
  },
};

function shortAnswer(a: string) {
  if (a.length <= 220) return a;
  return a.slice(0, 220).replace(/\s+\S*$/, "") + "…";
}

function RequestBox({ title, text, button, titleAttr }: { title: string; text: string; button: Link; titleAttr?: boolean }) {
  if (!title && !text) return null;
  return (
    <div className="request">
      <div className="request-l">
        <div className="sym" style={{ ["--cat" as any]: "transparent" }}>+</div>
        <div><h3 {...(titleAttr ? { "data-s-req-title": "" } : {})}>{title}</h3><p className="muted">{text}</p></div>
      </div>
      <Btn link={button} />
    </div>
  );
}

/** "{count}" in any section text becomes the number of published scrapers, so headings never go stale. */
const withCount = (data: Record<string, any>, n: number) => JSON.parse(JSON.stringify(data).replaceAll("{count}", String(n)));

export const KNOWN_SECTIONS = Object.keys(RENDER);

export function Sections({ sections, site }: { sections: Section[]; site: SiteData }) {
  const shown = sections.filter(s => s.enabled !== false && RENDER[s.type]);
  return (
    <>
      {shown.map(s => {
        const Comp = RENDER[s.type];
        const secProps: Record<string, string> = s.anchor ? { id: s.anchor, "data-sec": s.anchor } : {};
        return <Comp key={s.id} s={s} d={withCount(s.data || {}, site.scrapers.length)} site={site} secProps={secProps} />;
      })}
    </>
  );
}
