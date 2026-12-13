import { NextResponse } from "next/server";
import { redirect } from "next/navigation";
import { AccountShell } from "@/components/account/AccountShell";
import { SetupNotice } from "@/components/admin/SetupNotice";
import { requireAccount } from "@/lib/account";
import { getSettings } from "@/lib/data";
import { hasSupabase } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";
export const metadata = { title: { default: "My account", template: "%s · My account" } };

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  if (!hasSupabase) return <SetupNotice />;
  const ctx = await requireAccount();
  if (ctx instanceof NextResponse) {
    if (ctx.status === 401) redirect("/signin");
    const { error } = await ctx.json();
    return (
      <div className="lg-wrap"><div className="lg-card setup">
        <h1>Account unavailable</h1>
        <p>{error} Contact us if you think this is a mistake.</p>
        <form action="/auth/signout?to=signin" method="post"><button className="a-btn">Sign out</button></form>
      </div></div>
    );
  }
  const settings = await getSettings();
  return <AccountShell siteName={settings.site_name} brandMark={settings.brand_mark} name={ctx.name} email={ctx.email} staff={ctx.staff}>{children}</AccountShell>;
}
