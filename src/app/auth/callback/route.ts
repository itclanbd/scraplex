import { NextResponse, after } from "next/server";
import { grantSignupCredits } from "@/lib/billing/service";
import { createApiAccounts } from "@/lib/scraplex-api/accounts";
import { serverClient } from "@/lib/supabase/server";

/* Links in password-reset and email-change emails land here: swap the one-time code for a session, then continue. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const next = url.searchParams.get("next") || "/admin/profile";
  const safeNext = next.startsWith("/admin") || next.startsWith("/account") ? next : "/admin";
  if (code) {
    const supabase = await serverClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      // A customer arriving from the confirmation email gets welcome credits and their API accounts.
      const user = data.user;
      if (safeNext.startsWith("/account") && user) {
        await grantSignupCredits(user.id);
        if (user.email) after(() => createApiAccounts(user.id, user.email!));
      }
      return NextResponse.redirect(new URL(safeNext, url.origin));
    }
  }
  const err = url.searchParams.get("error_description") || "That link has expired or was already used. Request a new one.";
  return NextResponse.redirect(new URL(`/login?error=${encodeURIComponent(err)}`, url.origin));
}
