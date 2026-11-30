import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { getGuides, getPagePaths, getScrapers, getSettings } from "@/lib/data";
import { siteUrl } from "@/lib/site";

/* /sitemap.xml: every published, indexable page, scraper and guide.
   The domain comes from Settings > Site URL, or from the request so previews work too. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [settings, pages, scrapers, guides] = await Promise.all([getSettings(), getPagePaths(), getScrapers(), getGuides()]);
  let base = siteUrl(settings);
  if (!base) {
    const h = await headers();
    const host = (h.get("x-forwarded-host") || h.get("host") || "").split(",")[0].trim();
    base = host ? `${(h.get("x-forwarded-proto") || "https").split(",")[0].trim()}://${host}` : "";
  }
  const d = (v?: string) => (v ? new Date(v) : undefined);
  return [
    ...pages.filter(p => !p.noindex && p.path !== "/404").map(p => ({ url: base + (p.path === "/" ? "/" : p.path), lastModified: d(p.updated_at) })),
    ...scrapers.map(s => ({ url: `${base}/scrapers/${s.slug}`, lastModified: d(s.updated_at) })),
    ...guides.map(g => {
      const mod = g.updated_at && g.updated_at.slice(0, 10) > g.date ? g.updated_at : g.date;
      return { url: `${base}/guides/${g.slug}`, lastModified: d(mod) };
    }),
  ];
}
