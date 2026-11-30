import { Sections } from "../sections";
import { Dock } from "./Dock";
import { JsonLd } from "@/lib/seo";
import { siteUrl } from "@/lib/site";
import type { Page, SiteData } from "@/lib/types";

/* Structured data inferred from what's on the page. */
function pageJsonLd(page: Page, site: SiteData) {
  const { settings } = site, base = siteUrl(settings);
  const org = { "@type": "Organization", name: settings.org_name, url: settings.org_url };
  const on = page.sections.filter(s => s.enabled !== false);
  const out: object[] = [];
  if (page.path === "/") {
    out.push({ "@context": "https://schema.org", "@type": "WebSite", name: settings.site_name, ...(base ? { url: base + "/" } : {}), publisher: org });
  }
  if (page.path === "/about") {
    out.push({ "@context": "https://schema.org", "@type": "AboutPage", name: page.seo_title || page.title, mainEntity: { ...org, brand: { "@type": "Brand", name: settings.site_name } } });
  }
  if (on.some(s => s.type === "guide_browser")) {
    out.push({ "@context": "https://schema.org", "@type": "CollectionPage", name: page.title, hasPart: site.guides.map(g => ({ "@type": "Article", headline: g.title, url: `${base}/guides/${g.slug}` })) });
  }
  if (on.some(s => s.type === "quote_form")) {
    out.push({ "@context": "https://schema.org", "@type": "Service", name: page.title, description: page.seo_description, provider: org });
  }
  const faqs = on.filter(s => s.type === "faq" || s.type === "faq_chat").flatMap(s => s.data.items || []);
  if (faqs.length) {
    out.push({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map((f: any) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) });
  }
  return out;
}

export function PageView({ page, site }: { page: Page; site: SiteData }) {
  const on = page.sections.filter(s => s.enabled !== false);
  const sectionTips = on.filter(s => s.anchor).map(s => ({ anchor: s.anchor!, tip: s.tip || null, hide: s.type === "home_hero" }));
  return (
    <>
      <JsonLd data={pageJsonLd(page, site)} />
      <main id="top">
        <Sections sections={page.sections} site={site} />
      </main>
      <Dock pageTip={page.tip} sectionTips={sectionTips} />
    </>
  );
}
