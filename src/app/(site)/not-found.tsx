import type { Metadata } from "next";
import { PageView } from "@/components/site/PageView";
import { getPage, getSiteData } from "@/lib/data";

export const metadata: Metadata = { title: "Page not found", robots: { index: false } };

/* The 404 page is the CMS page at /404. */
export default async function NotFound() {
  const [page, site] = await Promise.all([getPage("/404"), getSiteData()]);
  if (!page) {
    return <main><section className="page-hero"><div className="wrap"><h1>Page not <span className="hl">found</span></h1><p className="lede"><a href="/">Go to the home page</a></p></div></section></main>;
  }
  return <PageView page={page} site={site} />;
}
