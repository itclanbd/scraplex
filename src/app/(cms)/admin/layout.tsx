import { NextResponse } from "next/server";
import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/AdminShell";
import { SetupNotice } from "@/components/admin/SetupNotice";
import { requireAccount } from "@/lib/account";
import { requireUser } from "@/lib/admin-api";
import { getSettings } from "@/lib/data";
import { hasSupabase } from "@/lib/supabase/env";
import type { Profile } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!hasSupabase) return <SetupNotice />;
  // Same check the API uses: signed in, account active, role with at least one permission.
  const ctx = await requireUser();
  if (ctx instanceof NextResponse) {
    if (ctx.status === 401) redirect("/login");
    // Customers who land here belong in their own area.
    const account = await requireAccount();
    if (!(account instanceof NextResponse) && !account.staff) redirect("/account");
    return (
      <div className="lg-wrap"><div className="lg-card setup">
        <h1>No CMS access</h1>
        <p>Your account is signed in, but it&apos;s disabled or its role has no permissions. Ask an administrator to give you a role.</p>
        <form action="/auth/signout" method="post"><button className="a-btn">Sign out</button></form>
      </div></div>
    );
  }
  const [{ data: profile }, settings] = await Promise.all([
    ctx.supabase.from("profiles").select("*").eq("id", ctx.userId).maybeSingle(),
    getSettings(),
  ]);
  const initial = { ...(profile as Profile), email: ctx.email || profile?.email || "" };
  return (
    <AdminShell initial={initial} permissions={ctx.perms} siteName={settings.site_name} brandMark={settings.brand_mark}>
      {children}
    </AdminShell>
  );
}
