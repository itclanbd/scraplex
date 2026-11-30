import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/AdminShell";
import { SetupNotice } from "@/components/admin/SetupNotice";
import { getSettings } from "@/lib/data";
import { hasSupabase } from "@/lib/supabase/env";
import { serverClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!hasSupabase) return <SetupNotice />;
  const supabase = await serverClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const [{ data: profile }, settings] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    getSettings(),
  ]);
  if (!profile || !["admin", "editor"].includes(profile.role)) {
    return (
      <div className="lg-wrap"><div className="lg-card setup">
        <h1>No CMS access</h1>
        <p>You&apos;re signed in as {user.email}, but this account has no CMS role. Ask an admin to set your role to editor in the <code>profiles</code> table.</p>
      </div></div>
    );
  }
  return <AdminShell initial={{ ...(profile as Profile), email: user.email || profile.email }} siteName={settings.site_name} brandMark={settings.brand_mark}>{children}</AdminShell>;
}
