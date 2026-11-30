import type { Metadata, Viewport } from "next";
import { Schibsted_Grotesk } from "next/font/google";
import "@/styles/admin.css";

const sans = Schibsted_Grotesk({ subsets: ["latin"], weight: "variable", variable: "--a-font", display: "swap" });

export const metadata: Metadata = { title: { default: "CMS", template: "%s · CMS" }, robots: { index: false, follow: false }, icons: { icon: "/favicon.svg" } };
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

/* Root layout for /login and /admin. Separate from the public site so admin styles never load there. */
export default function CmsRoot({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={sans.variable}>
      <body className="a-body">{children}</body>
    </html>
  );
}
