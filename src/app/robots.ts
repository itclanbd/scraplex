import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { getSettings } from "@/lib/data";
import { siteUrl } from "@/lib/site";

/* Production: allow crawling, point to the sitemap. Vercel preview deployments: block everything. */
export default async function robots(): Promise<MetadataRoute.Robots> {
  if (process.env.VERCEL_ENV === "preview") return { rules: { userAgent: "*", disallow: "/" } };
  let base = siteUrl(await getSettings());
  if (!base) {
    const h = await headers();
    const host = (h.get("x-forwarded-host") || h.get("host") || "").split(",")[0].trim();
    base = host ? `${(h.get("x-forwarded-proto") || "https").split(",")[0].trim()}://${host}` : "";
  }
  return { rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/admin", "/login", "/account", "/signin", "/signup"] }, sitemap: `${base}/sitemap.xml` };
}
