import type { Metadata } from "next";
import { notFound } from "next/navigation";
import NextLink from "next/link";
import { Lex } from "@/components/site/Lex";
import { Btn, SmartLink } from "@/components/site/Btn";
import { RawHtml } from "@/components/site/Html";
import { Dock } from "@/components/site/Dock";
import { GuideCard, Gsym } from "@/components/site/Cards";
import { TocSpy } from "@/components/sections/Filters";
import { CtaBand, FaqList } from "@/components/sections";
import { getSiteData } from "@/lib/data";
import { JsonLd, pageMetadata } from "@/lib/seo";
import { apifyUrl, priceLabel, rewriteGuideLinks, unitLabel } from "@/lib/site";
import { fill, fmtDate } from "@/lib/util";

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
  const more = guides.filter(x => x.slug !== g.slug).sort((a, b) => Number(a.scraper_slug !== g.scraper_slug) - Number(b.scraper_slug !== g.scraper_slug)).slice(0, 3);
  const cta = g.cta || (s ? fill(T.cta_default, { price: priceLabel(s), unit: unitLabel(s) }) : "");
  const body = rewriteGuideLinks(g.body, scrapers.map(x => x.slug)).trim();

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
              {s ? (
                <div className="cta-inline">
                  <h3>{fill(T.cta_title, { name: s.name })}</h3>
                  <p>{cta}</p>
                  <div className="btn-row">
                    <SmartLink className="btn btn-ink" href={apifyUrl(s, settings)} newTab>{T.cta_run}</SmartLink>
                    <NextLink className="btn" href={`/scrapers/${s.slug}`}>{T.cta_watch}</NextLink>
                  </div>
                </div>
              ) : null}
              {g.faq.length ? <h2 id="faq">FAQ</h2> : null}
            </div>
            {g.faq.length ? <FaqList items={g.faq} name="guide-faq" /> : null}
          </article>
          <aside className="aside">
            {g.toc.length ? <div className="box box-toc"><span className="c-label">{T.toc_label}</span><ol className="toc" data-toc>{g.toc.map(t => <li key={t.id}><a href={`#${t.id}`}>{t.label}</a></li>)}</ol></div> : null}
            {s ? (
              <div className="box">
                <div className="box-head"><Gsym s={s} /><div><b>{s.name}</b></div></div>
                <div className="box-price">{priceLabel(s)}<span>{unitLabel(s)}, {settings.templates.scraper.billed_by}</span></div>
                <NextLink className="btn btn-ink btn-sm" href={`/scrapers/${s.slug}`}>{T.box_demo}</NextLink>
                <SmartLink className="btn btn-sm" href={apifyUrl(s, settings)} newTab>{T.box_apify}</SmartLink>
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
