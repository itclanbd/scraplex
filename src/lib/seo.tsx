import type { Metadata } from "next";
import { siteUrl } from "./site";
import type { Settings } from "./types";

export function pageMetadata(settings: Settings, o: { title: string; description: string; path: string; type?: "website" | "article"; image?: string; noindex?: boolean; published?: string; modified?: string }): Metadata {
  const image = o.image || settings.default_og_image;
  return {
    title: { absolute: o.title },
    description: o.description,
    alternates: { canonical: o.path },
    robots: o.noindex ? { index: false, follow: true } : undefined,
    openGraph: {
      siteName: settings.site_name,
      title: o.title,
      description: o.description,
      type: o.type || "website",
      url: o.path,
      ...(image ? { images: [{ url: image }] } : {}),
      ...(o.type === "article" ? { publishedTime: o.published, modifiedTime: o.modified } : {}),
    },
    twitter: { card: image ? "summary_large_image" : "summary", title: o.title, description: o.description, ...(image ? { images: [image] } : {}) },
  };
}

export function metadataBase(settings: Settings): URL | undefined {
  const u = siteUrl(settings);
  try { return u ? new URL(u) : undefined; } catch { return undefined; }
}

export function JsonLd({ data }: { data: object[] }) {
  if (!data.length) return null;
  return <>{data.map((d, i) => <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(d).replace(/</g, "\\u003c") }} />)}</>;
}
