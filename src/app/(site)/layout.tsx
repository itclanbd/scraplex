import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { JetBrains_Mono, Schibsted_Grotesk } from "next/font/google";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { SiteEffects } from "@/components/site/SiteEffects";
import { getSiteData } from "@/lib/data";
import { metadataBase } from "@/lib/seo";
import { menuChildren, verificationToken } from "@/lib/site";
import "@/styles/site.css";
import "@/styles/site-extra.css";

const sans = Schibsted_Grotesk({ subsets: ["latin"], weight: "variable", variable: "--font-sans", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], weight: ["400", "600"], variable: "--font-mono", display: "swap" });

// Pages are prerendered and cached. Saving in the CMS refreshes them at once; this is the fallback
// for edits made directly in Supabase.
export const revalidate = 300;

const THEME = 'try{var t=localStorage.getItem("theme");if(t==="dark"||t==="light")document.documentElement.setAttribute("data-theme",t)}catch(e){}';

export async function generateMetadata(): Promise<Metadata> {
  const { settings } = await getSiteData();
  const token = verificationToken(settings.google_site_verification);
  return {
    metadataBase: metadataBase(settings),
    applicationName: settings.site_name,
    icons: { icon: { url: "/favicon.svg", type: "image/svg+xml" } },
    ...(token ? { verification: { google: token } } : {}),
  };
}

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const site = await getSiteData();
  const { settings } = site;
  const ga = /^G-[A-Z0-9]{4,}$/.test((settings.ga_measurement_id || "").trim()) ? settings.ga_measurement_id.trim() : "";
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME }} />
      </head>
      <body>
        <Header items={(site.menus.header?.items || []).map(i => ({ ...i, children: menuChildren(i, site) }))} siteName={settings.site_name} brandMark={settings.brand_mark} cta={settings.header_cta} />
        {children}
        <Footer site={site} />
        <SiteEffects />
        {ga ? (
          <>
            <Script src={`https://www.googletagmanager.com/gtag/js?id=${ga}`} strategy="afterInteractive" />
            <Script id="ga" strategy="afterInteractive">{`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config',${JSON.stringify(ga)});`}</Script>
          </>
        ) : null}
      </body>
    </html>
  );
}
