import type { Metadata } from "next";
import { notFound } from "next/navigation";
import NextLink from "next/link";
import { Lex } from "@/components/site/Lex";
import { Btn, BtnRow, SmartLink } from "@/components/site/Btn";
import { RawHtml } from "@/components/site/Html";
import { Dock } from "@/components/site/Dock";
import { GuideCard, Gsym } from "@/components/site/Cards";
import { TocSpy } from "@/components/sections/Filters";
import { CtaBand, FaqList } from "@/components/sections";
import { getSiteData } from "@/lib/data";
import { JsonLd, pageMetadata } from "@/lib/seo";
import { guideToc, priceLabel, relatedGuides, rewriteGuideLinks, runLink, unitLabel } from "@/lib/site";
import { fill, fmtDate } from "@/lib/util";
import type { Link } from "@/lib/types";

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = true;

export async function generateStaticParams() {
  const { guides } = await getSiteData();
  return guides.map(g => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { guides, settings } = await getSiteData();
  const g = guides.find(x => x.slug === slug);
  if (!g) return {};
  return pageMetadata(settings, {
    title: g.seo_title || `${g.title} | ${settings.site_name}`,
    description: g.seo_description || g.description,
    path: `/guides/${g.slug}`,
    type: "article",
    image: g.cover_image,
    published: g.date,
    modified: g.updated_at || g.date,
  });
}

export default async function GuidePage({ params }: Props) {
  const { slug } = await params;
  const { guides, scrapers, settings } = await getSiteData();
  const g = guides.find(x => x.slug === slug);
  if (!g) notFound();
  const T = settings.templates.guide;
  const s = scrapers.find(x => x.slug === g.scraper_slug);
  const name = s?.name || "";
  const related = relatedGuides(g, guides, scrapers);
  const more = guides.filter(x => x.slug !== g.slug && !related.includes(x)).slice(0, 3);
  const vars: Record<string, string> = s ? { name: s.name, price: priceLabel(s), unit: unitLabel(s) } : { name: "" };
  const box = g.cta_box || { hide: false, title: "", buttons: [] };
  const ctaDefault = s?.run_on_platform ? "{price} {unit}. Runs on Scraplex with credits." : T.cta_default;
  const cta = fill(g.cta || (s ? ctaDefault : ""), vars);
  const ctaTitle = fill(box.title || (s ? T.cta_title : ""), vars);
  const ctaButtons: Link[] = box.buttons?.length ? box.buttons : s ? [
    { ...runLink(s, settings, T.cta_run), style: "ink" },
    { label: T.cta_watch, href: `/scrapers/${s.slug}`, style: "plain" },
  ] : [];
  const { html: body, toc: headings } = guideToc(rewriteGuideLinks(g.body, scrapers.map(x => x.slug)).trim(), ["related-guides", "faq"]);
  const relatedTitle = T.related_title || "Related guides";
  const toc = [
    ...headings,
    ...(related.length ? [{ id: "related-guides", label: relatedTitle }] : []),
    ...(g.faq.length ? [{ id: "faq", label: "FAQ" }] : []),
  ];

  const jsonld = [
    { "@context": "https://schema.org", "@type": "Article", headline: g.title, description: g.description, datePublished: g.date, dateModified: (g.updated_at || g.date).slice(0, 10),
      ...(g.cover_image ? { image: g.cover_image } : {}),
      author: { "@type": "Organization", name: settings.org_name, url: settings.org_url }, publisher: { "@type": "Organization", name: settings.site_name } },
    ...(g.faq.length ? [{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: g.faq.map(f => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }] : []),
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: T.crumb, item: "/guides" },
      { "@type": "ListItem", position: 2, name: g.title },
    ] },
  ];

  return (
    <>
      <JsonLd data={jsonld} />
      <main>
        <div className="read-bar" aria-hidden="true"><i></i></div>
        <div className="wrap art-grid">
          <article>
            <header className="art-head">
              <nav className="crumbs" aria-label="Breadcrumb"><NextLink href="/guides">{T.crumb}</NextLink>{name ? <><span>/</span><span>{name}</span></> : null}</nav>
              <h1>{g.title}</h1>
              <p className="lede">{g.description}</p>
              <div className="byline"><span>{T.byline}</span><span>{T.updated_label} <time dateTime={g.date}>{fmtDate(g.date)}</time></span><span>{g.read_time} read</span></div>
            </header>
            {g.answer ? (
              <div className="answer">
                <Lex />
                <div className="say"><b>{T.answer_label}</b>{g.answer}</div>
              </div>
            ) : null}
            <div className="prose">
              <RawHtml as="div" className="prose-body" html={body} />
              {related.length ? (
                <>
                  <h2 id="related-guides">{relatedTitle}</h2>
                  <ul>{related.map(x => <li key={x.slug}><NextLink href={`/guides/${x.slug}`}>{x.title}</NextLink></li>)}</ul>
                </>
              ) : null}
              {!box.hide && (ctaTitle || cta || ctaButtons.length) ? (
                <div className="cta-inline">
                  {ctaTitle ? <h3>{ctaTitle}</h3> : null}
                  {cta ? <p>{cta}</p> : null}
                  <BtnRow links={ctaButtons} />
                </div>
              ) : null}
              {g.faq.length ? <h2 id="faq">FAQ</h2> : null}
            </div>
            {g.faq.length ? <FaqList items={g.faq} name="guide-faq" /> : null}
          </article>
          <aside className="aside">
            {toc.length ? <div className="box box-toc"><span className="c-label">{T.toc_label}</span><ol className="toc" data-toc>{toc.map(t => <li key={t.id}><a href={`#${t.id}`}>{t.label}</a></li>)}</ol></div> : null}
            {s ? (
              <div className="box">
                <div className="box-head"><Gsym s={s} /><div><b>{s.name}</b></div></div>
                <div className="box-price">{priceLabel(s)}<span>{unitLabel(s)}{s.run_on_platform ? "" : `, ${settings.templates.scraper.billed_by}`}</span></div>
                <NextLink className="btn btn-ink btn-sm" href={`/scrapers/${s.slug}`}>{T.box_demo}</NextLink>
                <SmartLink className="btn btn-sm" href={runLink(s, settings, T.box_apify).href} newTab={runLink(s, settings, T.box_apify).newTab}>{runLink(s, settings, T.box_apify).label}</SmartLink>
              </div>
            ) : null}
            <div className="box hl">
              <h3>{T.side_title}</h3>
              <p className="muted">{T.side_text}</p>
              <Btn link={T.side_button} small />
            </div>
          </aside>
        </div>

        {more.length ? (
          <section className="more">
            <div className="wrap">
              <div className="section-head" style={{ marginBottom: 28 }}><span className="eyebrow">{T.more_eyebrow}</span><h2>{T.more_title}</h2></div>
              <div className="guide-cards">{more.map(x => <GuideCard key={x.slug} g={x} s={scrapers.find(y => y.slug === x.scraper_slug)} />)}</div>
            </div>
          </section>
        ) : null}

        <CtaBand title={settings.band.title} text={settings.band.text} buttons={settings.band.buttons} />
      </main>
      <TocSpy />
      <Dock pageTip={{ ...T.tip, text: fill(T.tip.text, { name }) }} />
    </>
  );
}
