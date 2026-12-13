import { SignForm } from "@/components/account/SignForm";
import { SetupNotice } from "@/components/admin/SetupNotice";
import { getSettings } from "@/lib/data";
import { hasSupabase } from "@/lib/supabase/env";

export const metadata = { title: { absolute: "Create an account" } };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if (!hasSupabase) return <SetupNotice />;
  const [{ next = "/account" }, settings] = await Promise.all([searchParams, getSettings()]);
  return <SignForm initial="signup" next={next} siteName={settings.site_name} brandMark={settings.brand_mark} />;
}
