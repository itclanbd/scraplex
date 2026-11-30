import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageView } from "@/components/site/PageView";
import { getPage, getPagePaths, getSiteData } from "@/lib/data";
import { pageMetadata } from "@/lib/seo";

/* Every CMS page: /, /about, /custom, /scrapers, /guides and any page added in the CMS. */
type Props = { params: Promise<{ slug?: string[] }> };

const toPath = (slug?: string[]) => "/" + (slug || []).join("/");
const RESERVED = new Set(["/404"]);

export const dynamicParams = true;

export async function generateStaticParams() {
  const pages = await getPagePaths();
  return pages.filter(p => !RESERVED.has(p.path)).map(p => ({ slug: p.path === "/" ? [] : p.path.slice(1).split("/") }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const path = toPath((await params).slug);
  const [page, { settings }] = await Promise.all([getPage(path), getSiteData()]);
  if (!page || RESERVED.has(path)) return {};
  return pageMetadata(settings, {
    title: page.seo_title || `${page.title} | ${settings.site_name}`,
    description: page.seo_description,
    path,
    image: page.og_image,
    noindex: page.noindex,
  });
}

export default async function CmsPage({ params }: Props) {
  const path = toPath((await params).slug);
  if (RESERVED.has(path)) notFound();
  const [page, site] = await Promise.all([getPage(path), getSiteData()]);
  if (!page) notFound();
  return <PageView page={page} site={site} />;
}
