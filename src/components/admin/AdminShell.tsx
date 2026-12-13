"use client";
import { useState } from "react";
import NextLink from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { StoreProvider } from "./StoreProvider";
import { ToastProvider, initials, isDirty } from "./ui";
import { PermsProvider } from "./perms";
import { can, type Permission } from "@/lib/permissions";
import { useGetProfileQuery, useGetStatsQuery } from "@/lib/store/api";
import { browserClient } from "@/lib/supabase/browser";
import type { Profile } from "@/lib/types";

const NAV: { href: string; label: string; icon: string; perm?: Permission; badge?: boolean; any?: Permission[] }[] = [
  { href: "/admin", label: "Dashboard", icon: "M3 12l9-8 9 8M5 10v10h14V10" },
  { href: "/admin/pages", label: "Pages", perm: "pages.view", icon: "M6 3h9l4 4v14H6zM14 3v5h5" },
  { href: "/admin/menus", label: "Menus", perm: "menus.view", icon: "M4 6h16M4 12h16M4 18h10" },
  { href: "/admin/scrapers", label: "Scrapers", perm: "scrapers.view", icon: "M4 5h16v14H4zM4 10h16M9 10v9" },
  { href: "/admin/guides", label: "Guides", perm: "guides.view", icon: "M5 4h10a4 4 0 0 1 4 4v12H9a4 4 0 0 1-4-4zM9 9h6M9 13h6" },
  { href: "/admin/media", label: "Media", perm: "media.view", icon: "M4 5h16v14H4zM4 15l5-5 4 4 3-3 4 4" },
  { href: "/admin/leads", label: "Leads", perm: "leads.view", icon: "M4 6h16v12H4zM4 7l8 6 8-6", badge: true },
  { href: "/admin/customers", label: "Customers", perm: "billing.view", icon: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0" },
  { href: "/admin/billing", label: "Billing", perm: "billing.view", icon: "M3 6h18v12H3zM3 10h18M7 15h4" },
  { href: "/admin/api", label: "API", perm: "billing.view", icon: "M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16" },
  { href: "/admin/users", label: "Users", any: ["users.view", "roles.manage"], icon: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M16 3.5a4 4 0 0 1 0 7.5M22 21a7 7 0 0 0-4-6.3" },
  { href: "/admin/settings", label: "Settings", any: ["settings.view", "mail.manage"], icon: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM19 12l2-1-1-3-2 .2-1.3-1.3.2-2-3-1-1 2h-1.8l-1-2-3 1 .2 2L6 8.2 4 8l-1 3 2 1v1.8l-2 1 1 3 2-.2 1.3 1.3-.2 2 3 1 1-2h1.8l1 2 3-1-.2-2 1.3-1.3 2 .2 1-3-2-1z" },
];

function Icon({ d }: { d: string }) {
  return <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
}

type Props = { initial: Profile; permissions: string[]; siteName: string; brandMark: string; children: React.ReactNode };

function Shell({ initial, permissions, siteName, brandMark, children }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { data: profile } = useGetProfileQuery();
  const { data: stats } = useGetStatsQuery();
  const me = profile || initial;
  // Fresh from the API when available, so a role change shows up without a reload.
  const perms = profile?.permissions || permissions;
  const nav = NAV.filter(n => (n.perm ? can(perms, n.perm) : n.any ? n.any.some(p => can(perms, p)) : true));

  const guard = (e: React.MouseEvent) => {
    if (isDirty() && !confirm("You have unsaved changes. Leave this page?")) e.preventDefault();
    else setOpen(false);
  };
  const signOut = async () => {
    if (isDirty() && !confirm("You have unsaved changes. Sign out anyway?")) return;
    await browserClient().auth.signOut();
    router.replace("/login");
    router.refresh();
  };
  const active = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname.startsWith(href));

  return (
    <div className={"a-shell" + (open ? " nav-open" : "")}>
      <aside className="a-side">
        <NextLink href="/admin" className="a-brand" onClick={guard}><span className="a-mark">{brandMark || siteName.slice(0, 2)}</span><span>{siteName}<small>CMS</small></span></NextLink>
        <nav className="a-nav" aria-label="CMS">
          {nav.map(n => (
            <NextLink key={n.href} href={n.href} onClick={guard} aria-current={active(n.href) ? "page" : undefined}>
              <Icon d={n.icon} />{n.label}
              {n.badge && stats?.new_leads ? <span className="a-count" title="New leads">{stats.new_leads}</span> : null}
            </NextLink>
          ))}
        </nav>
        <div className="a-side-foot">
          <a href="/" target="_blank" rel="noopener" className="a-viewsite">View site ↗</a>
          <NextLink href="/admin/profile" className="a-me" onClick={guard} aria-current={active("/admin/profile") ? "page" : undefined}>
            {me.avatar_url ? <img src={me.avatar_url} alt="" className="a-avatar" /> : <span className="a-avatar">{initials(me.full_name, me.email)}</span>}
            <span><b>{me.full_name || "Your profile"}</b><small>{profile?.role_name || me.email}</small></span>
          </NextLink>
          <button type="button" className="a-btn ghost sm a-signout" onClick={signOut}>Sign out</button>
        </div>
      </aside>
      <div className="a-main">
        <div className="a-topbar">
          <button type="button" className="a-icon-btn" aria-label="Menu" onClick={() => setOpen(o => !o)}>☰</button>
          <span>{siteName} CMS</span>
        </div>
        <main className="a-content"><PermsProvider value={perms}>{children}</PermsProvider></main>
      </div>
      <div className="a-scrim" onClick={() => setOpen(false)} />
    </div>
  );
}

export function AdminShell(props: Props) {
  return (
    <StoreProvider>
      <ToastProvider>
        <Shell {...props} />
      </ToastProvider>
    </StoreProvider>
  );
}
