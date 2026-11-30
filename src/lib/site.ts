/* Helpers for rendering the public site. */
import type { MenuItem, Scraper, Settings, SiteData } from "./types";

export const priceLabel = (s: Pick<Scraper, "price">) => "$" + Number(s.price).toFixed(2);
export const unitLabel = (s: Pick<Scraper, "unit">) => `per 1,000 ${s.unit}`;
export const apifyUrl = (s: Pick<Scraper, "slug" | "apify_url">, settings: Settings) => s.apify_url || settings.apify_base + s.slug;

/** Absolute site URL without trailing slash, or "" when unknown. */
export function siteUrl(settings?: Settings) {
  const v = settings?.site_url || process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "");
  return v.replace(/\/+$/, "");
}

/** Guide bodies link to "#<scraper-slug>" and "#custom"; point them at the real pages. */
export function rewriteGuideLinks(body: string, slugs: string[]) {
  let out = body.replace(/href="#custom"/g, 'href="/custom"');
  for (const slug of slugs) out = out.split(`href="#${slug}"`).join(`href="/scrapers/${slug}"`);
  return out;
}

/** Accept either the bare token or the whole <meta ... content="..."> tag Search Console gives you. */
export function verificationToken(v: string) {
  const m = (v || "").match(/content="([^"]+)"/);
  return (m ? m[1] : v || "").trim();
}

/** A menu item's links: its own children, or filled from scrapers or guides. */
export function menuChildren(item: MenuItem, site: Pick<SiteData, "scrapers" | "guides">): MenuItem[] {
  if (item.source === "scrapers") return site.scrapers.map(s => ({ id: s.slug, label: s.short_name || s.name, href: `/scrapers/${s.slug}` }));
  if (item.source === "guides") return site.guides.slice(0, 6).map(g => ({ id: g.slug, label: g.title, href: `/guides/${g.slug}` }));
  return item.children || [];
}
