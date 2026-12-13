"use client";
import { useState } from "react";
import NextLink from "next/link";
import { usePathname } from "next/navigation";
import { ToastProvider, initials } from "../admin/ui";
import { browserClient } from "@/lib/supabase/browser";

const NAV = [
  { href: "/account", label: "Dashboard" },
  { href: "/account/run", label: "Run a scraper" },
  { href: "/account/plans", label: "Plans" },
  { href: "/account/history", label: "History" },
  { href: "/account/settings", label: "Account" },
];

export function AccountShell({ siteName, brandMark, name, email, staff, children }: { siteName: string; brandMark: string; name: string; email: string; staff: boolean; children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const signOut = async () => { await browserClient().auth.signOut(); window.location.assign("/signin"); };
  return (
    <ToastProvider>
      <div className={"a-shell" + (open ? " nav-open" : "")}>
        <aside className="a-side">
          <NextLink href="/account" className="a-brand"><span className="a-mark">{brandMark || siteName.slice(0, 2)}</span><span>{siteName}<small>My account</small></span></NextLink>
          <nav className="a-nav" aria-label="Account">
            {NAV.map(n => <NextLink key={n.href} href={n.href} onClick={() => setOpen(false)} aria-current={(n.href === "/account" ? pathname === n.href : pathname.startsWith(n.href)) ? "page" : undefined}>{n.label}</NextLink>)}
          </nav>
          <div className="a-side-foot">
            {staff ? <NextLink href="/admin" className="a-viewsite">Open the CMS</NextLink> : null}
            <a href="/" className="a-viewsite">Back to the site ↗</a>
            <div className="a-me"><span className="a-avatar">{initials(name, email)}</span><span><b>{name || "Your account"}</b><small>{email}</small></span></div>
            <button type="button" className="a-btn ghost sm a-signout" onClick={signOut}>Sign out</button>
          </div>
        </aside>
        <div className="a-main">
          <div className="a-topbar"><button type="button" className="a-icon-btn" aria-label="Menu" onClick={() => setOpen(o => !o)}>☰</button><span>{siteName}</span></div>
          <main className="a-content">{children}</main>
        </div>
        <div className="a-scrim" onClick={() => setOpen(false)} />
      </div>
    </ToastProvider>
  );
}
