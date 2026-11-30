import { LoginForm } from "@/components/admin/LoginForm";
import { SetupNotice } from "@/components/admin/SetupNotice";
import { getSettings } from "@/lib/data";
import { hasSupabase } from "@/lib/supabase/env";

export const metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  if (!hasSupabase) return <SetupNotice />;
  const [{ next = "/admin", error = "" }, settings] = await Promise.all([searchParams, getSettings()]);
  return <LoginForm next={next} siteName={settings.site_name} brandMark={settings.brand_mark} initialError={error.slice(0, 200)} />;
}
