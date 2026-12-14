import { SignForm } from "@/components/account/SignForm";
import { SetupNotice } from "@/components/admin/SetupNotice";
import { getSettings, getSignupCredits } from "@/lib/data";
import { hasSupabase } from "@/lib/supabase/env";

export const metadata = { title: { absolute: "Create an account" } };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if (!hasSupabase) return <SetupNotice />;
  const [{ next = "/account" }, settings, signupCredits] = await Promise.all([searchParams, getSettings(), getSignupCredits()]);
  return <SignForm initial="signup" next={next} siteName={settings.site_name} brandMark={settings.brand_mark} signupCredits={signupCredits} />;
}
