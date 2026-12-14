/* Helpers for rendering the public site. */
import type { Guide, MenuItem, Scraper, Settings, SiteData } from "./types";
import { slugify } from "./util";

type Priced = Pick<Scraper, "price" | "run_on_platform" | "cost_per_record"> & Partial<Pick<Scraper, "unit">>;

/** Per-record credit rate for a platform scraper (falls back to price / bundle size). */
export function scraperCreditRate(s: Priced, defaultRate = 0.1): number {
  if (s.cost_per_record != null) return Math.round(Number(s.cost_per_record) * 1000) / 1000;
  const price = Number(s.price);
  if (Number.isFinite(price) && price >= 0) {
    const bundle = parseInt(s.unit || "", 10);
    return bundle > 1 ? Math.round((price / bundle) * 1000) / 1000 : Math.round(price * 1000) / 1000;
  }
  return defaultRate;
}

/** Normalize a scraper's dynamic price & unit from its record-based credit setting. */
export function resolveScraperCosting<T extends Scraper>(s: T, defaultRate = 0.1): T {
  const price = Number(s.price);
  const cpr = s.cost_per_record != null ? Math.round(Number(s.cost_per_record) * 1000) / 1000 : null;
  if (!s.run_on_platform) return { ...s, price, cost_per_record: cpr };
  const effective = cpr ?? defaultRate;
  const unit = /^\d+\s+/.test(s.unit || "") ? s.unit.replace(/^\d+\s+/, "").replace(/s$/, "") || "record" : (s.unit || "record");
  return { ...s, price: effective, cost_per_record: effective, unit };
}

/** Platform scrapers are paid in credits; Apify ones in dollars per 1,000 results. */
export const priceLabel = (s: Priced) => {
  const raw = s.run_on_platform && s.cost_per_record != null ? Number(s.cost_per_record) : Number(s.price);
  const val = Math.round(raw * 1000) / 1000;
  return s.run_on_platform ? `${val} credit${val <= 1 ? "" : "s"}` : "$" + Number(s.price).toFixed(2);
};
export const unitLabel = (s: Pick<Scraper, "unit" | "run_on_platform">) => (s.run_on_platform ? `per ${s.unit}` : `per 1,000 ${s.unit}`);
export const apifyUrl = (s: Pick<Scraper, "slug" | "apify_url">, settings: Settings) => s.apify_url || settings.apify_base + s.slug;

/** The main button of a scraper: run it here, or on Apify. */
export const runLink = (s: Pick<Scraper, "slug" | "apify_url" | "run_on_platform">, settings: Settings, apifyText: string) =>
  s.run_on_platform ? { href: "/account/run", label: "Try now", newTab: false } : { href: apifyUrl(s, settings), label: apifyText, newTab: true };

/** Absolute site URL without trailing slash, or "" when unknown. */
export function siteUrl(settings?: Settings) {
  const v = settings?.site_url || process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "");
  return v.replace(/\/+$/, "");
}

/** Guide bodies link to "#<scraper-slug>" and "#custom"; point them at the real pages and wrap bare tables for mobile scroll. */
export function rewriteGuideLinks(body: string, slugs: string[]) {
  let out = body.replace(/href="#custom"/g, 'href="/custom"');
  for (const slug of slugs) out = out.split(`href="#${slug}"`).join(`href="/scrapers/${slug}"`);
  out = out.replace(/<table\b[\s\S]*?<\/table>/gi, (tbl, offset: number, whole: string) => {
    const before = whole.slice(0, offset);
    if (/<div\b[^>]*class=["'][^"']*\btbl\b[^"']*["'][^>]*>\s*$/i.test(before)) return tbl;
    return `<div class="tbl">${tbl}</div>`;
  });
  return out;
}

const decode = (s: string) =>
  s.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/\s+/g, " ").trim();

/**
 * Build the "On this page" list from the body's <h2> headings. Headings without an id get one
 * made from their text, so editors never have to keep a contents list in sync by hand.
 */
export function guideToc(body: string, reserved: string[] = []) {
  const toc: { id: string; label: string }[] = [];
  const used = new Set(reserved);
  for (const m of body.matchAll(/\bid=["']([^"']+)["']/g)) used.add(m[1]);
  const html = body.replace(/<h2\b([^>]*)>([\s\S]*?)<\/h2>/gi, (whole, attrs: string, inner: string) => {
    const label = decode(inner);
    if (!label) return whole;
    const own = attrs.match(/\bid=["']([^"']+)["']/);
    let id = own?.[1] || "";
    if (!id) {
      const base = slugify(label) || "section";
      id = base;
      for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
      used.add(id);
    }
    toc.push({ id, label });
    return own ? whole : `<h2${attrs} id="${id}">${inner}</h2>`;
  });
  return { html, toc };
}

/** Other published guides on the same scraper or the same guide group, same scraper first. */
export function relatedGuides(g: Guide, guides: Guide[], scrapers: Scraper[]) {
  const group = (slug: string) => scrapers.find(s => s.slug === slug)?.guide_group || "";
  const mine = group(g.scraper_slug);
  return guides
    .filter(x => x.slug !== g.slug && (x.scraper_slug === g.scraper_slug || (!!mine && group(x.scraper_slug) === mine)))
    .sort((a, b) => Number(a.scraper_slug !== g.scraper_slug) - Number(b.scraper_slug !== g.scraper_slug) || b.date.localeCompare(a.date));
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
