import type { Metadata } from "next";
import { notFound } from "next/navigation";
import NextLink from "next/link";
import { Img } from "@/components/site/Img";
import { SmartLink } from "@/components/site/Btn";
import { Dock } from "@/components/site/Dock";
import { GuideCard, Gsym, ScraperCard } from "@/components/site/Cards";
import { DemoConsole } from "@/components/sections/DemoConsole";
import { CopyButton } from "@/components/sections/Filters";
import { CtaBand, FaqList } from "@/components/sections";
import { getSiteData } from "@/lib/data";
import { JsonLd, pageMetadata } from "@/lib/seo";
import { apifyUrl, priceLabel, runLink, unitLabel } from "@/lib/site";
import { fill } from "@/lib/util";

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = true;

export async function generateStaticParams() {
  const { scrapers } = await getSiteData();
  return scrapers.map(s => ({ slug: s.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { scrapers, settings } = await getSiteData();
  const s = scrapers.find(x => x.slug === slug);
  if (!s) return {};
  return pageMetadata(settings, {
    title: s.seo_title || `${s.name} | ${settings.site_name}`,
    description: s.seo_description || `${s.short} ${priceLabel(s)} ${unitLabel(s)}.`,
    path: `/scrapers/${s.slug}`,
  });
}

export default async function ScraperPage({ params }: Props) {
  const { slug } = await params;
  const site = await getSiteData();
  const { scrapers, guides, settings } = site;
  const s = scrapers.find(x => x.slug === slug);
  if (!s) notFound();
  const T = settings.templates.scraper;
  const ours = s.run_on_platform;
  const run = runLink(s, settings, T.apify_label);
  const apify = apifyUrl(s, settings);
  const actor = apify.replace(/^https?:\/\/apify\.com\//, "").replace(/\/+$/, "");
  const py = `from apify_client import ApifyClient\n\nclient = ApifyClient("YOUR_APIFY_TOKEN")\n\nrun = client.actor("${actor}").call(run_input=${s.run_input})\n\nfor item in client.dataset(run["defaultDatasetId"]).iterate_items():\n    print(item)`;
  // The site-wide questions are about Apify, so platform scrapers show only their own.
  const faqItems = [...s.faq, ...(ours ? [] : settings.general_faq.slice(0, Math.max(0, Number(T.general_faq_count) || 0)))];
  const myGuides = guides.filter(g => g.scraper_slug === s.slug);
  const related = s.related.map(r => scrapers.find(x => x.slug === r)).filter(Boolean).slice(0, 2) as typeof scrapers;
  const vars = { name: s.short_name || s.name };

  const jsonld = [
    { "@context": "https://schema.org", "@type": "SoftwareApplication", name: s.name, applicationCategory: "BusinessApplication", operatingSystem: "Web",
      description: s.intro, ...(ours ? {} : { offers: { "@type": "Offer", price: Number(s.price).toFixed(2), priceCurrency: "USD" } }), publisher: { "@type": "Organization", name: settings.org_name } },
    ...(faqItems.length ? [{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqItems.map(f => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }] : []),
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Scrapers", item: "/scrapers" },
      { "@type": "ListItem", position: 2, name: s.name },
    ] },
  ];

  return (
    <>
      <JsonLd data={jsonld} />
      <main>
        <section className="page-hero sp-hero">
          <div className="wrap">
            <nav className="crumbs" aria-label="Breadcrumb"><NextLink href="/scrapers">Scrapers</NextLink><span>/</span><span>{s.cat_name}</span></nav>
            <div className="sp-head">
              <div className={`sp-tile cat-${s.cat}`}><span className="sp-no">{s.no}</span><span className="sp-icon"><Img src={s.icon_url} alt={`${s.name} icon`} width={96} height={96} priority /></span><span className="sp-price">{priceLabel(s)}</span></div>
              <div className="sp-intro">
                <h1>{s.name}</h1>
                <p className="lede">{s.intro}</p>
                <div className="btn-row">
                  <a className="btn btn-mark" href="#demo">{T.watch_label}</a>
                  <SmartLink className="btn btn-ink" href={run.href} newTab={run.newTab}>{run.label}</SmartLink>
                  <SmartLink className="btn" href={T.custom_href}>{T.custom_label}</SmartLink>
                </div>
              </div>
            </div>
            <div className="facts">{s.facts.map((f, i) => {
              const val = ours && f.label.trim().toLowerCase() === "price"
                ? `${priceLabel(s)} ${unitLabel(s)}`
                : fill(f.value, { price: priceLabel(s), unit: unitLabel(s), name: s.short_name || s.name });
              return <div key={i} className="fact"><span>{f.label}</span><b>{val}</b></div>;
            })}</div>
          </div>
        </section>

        <section className="section" id="demo">
          <div className="wrap">
            <div className="section-head">
              <span className="eyebrow">{T.demo_eyebrow}</span>
              <h2>{fill(T.demo_title, vars)}</h2>
              <p className="lede">{T.demo_lede}</p>
            </div>
            <DemoConsole scrapers={[{ slug: s.slug, name: s.name, short_name: s.short_name, cat: s.cat, price: s.price, unit: s.unit, run_on_platform: s.run_on_platform, cost_per_record: s.cost_per_record, icon_url: s.icon_url, demo: s.demo }]} loop />
            <p className="picker-note" style={{ marginTop: 12 }}>{T.demo_note}</p>
          </div>
        </section>

        <section className="section">
          <div className="wrap">
            <div className="section-head"><span className="eyebrow">{T.output_eyebrow}</span><h2>{T.output_title}</h2><p className="lede">{T.output_lede}</p></div>
            <div className={"fgroups" + (s.field_groups.length % 3 ? " fg-2" : "")}>
              {s.field_groups.map((g, i) => <div key={i} className="fgroup"><h3>{g.group}</h3><div className="chips">{g.fields.split(",").map((x, k) => <span key={k} className="chip">{x.trim()}</span>)}</div></div>)}
            </div>
          </div>
        </section>

        <section className="section">
          <div className={"wrap" + (ours ? "" : " sp-split")}>
            <div>
              <div className="section-head"><span className="eyebrow">{T.input_eyebrow}</span><h2>{T.input_title}</h2></div>
              <div className="itable"><table><thead><tr><th>{T.input_col_option}</th><th>{T.input_col_desc}</th></tr></thead>
                <tbody>{s.inputs.map((x, i) => <tr key={i}><td><code>{x.option}</code></td><td>{x.description}</td></tr>)}</tbody></table></div>
            </div>
            {ours ? null : (
              <div>
                <div className="section-head"><span className="eyebrow">{T.dev_eyebrow}</span><h2>{T.dev_title}</h2><p className="lede">{T.dev_lede}</p></div>
                <div className="code code-copy"><CopyButton text={py} /><pre>{py}</pre></div>
              </div>
            )}
          </div>
        </section>

        <section className="section">
          <div className="wrap">
            <div className="section-head"><span className="eyebrow">{T.uses_eyebrow}</span><h2>{T.uses_title}</h2></div>
            <div className={`use-cards cat-${s.cat}`}>{s.uses.map((u, i) => <div key={i} className="use-card"><h3>{u.title}</h3><p>{u.text}</p></div>)}</div>
          </div>
        </section>

        <section className="section">
          <div className="wrap">
            <div className="section-head"><span className="eyebrow">{T.faq_eyebrow}</span><h2>{T.faq_title}</h2></div>
            <div className="faq-wrap">
              <FaqList items={faqItems} name="scraper-faq" />
              <aside className="faq-aside">
                {myGuides.length ? <><span className="c-label">{T.guides_label}{myGuides.length > 1 ? "s" : ""}</span>{myGuides.map(g => <GuideCard key={g.slug} g={g} s={s} />)}</> : null}
                <div className="box">
                  <div className="box-head"><Gsym s={s} /><div><b>{s.short_name}</b></div></div>
                  <div className="box-price">{priceLabel(s)}<span>{unitLabel(s)}{ours ? "" : `, ${T.billed_by}`}</span></div>
                  <SmartLink className="btn btn-ink btn-sm" href={run.href} newTab={run.newTab}>{run.label}</SmartLink>
                </div>
              </aside>
            </div>
          </div>
        </section>

        {related.length ? (
          <section className="section">
            <div className="wrap">
              <div className="section-head"><span className="eyebrow">{T.related_eyebrow}</span><h2>{T.related_title}</h2></div>
              <div className="cards">{related.map(r => <ScraperCard key={r.slug} s={r} cta={T.card_cta} />)}</div>
            </div>
          </section>
        ) : null}

        <CtaBand title={T.band_title} text={T.band_text} buttons={settings.band.buttons} />
      </main>
      <Dock pageTip={{ ...T.tip, text: fill(T.tip.text, vars) }} />
    </>
  );
}
