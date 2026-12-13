import { NextResponse } from "next/server";
import { serverClient } from "@/lib/supabase/server";

/* POST /auth/signout: sign out without JavaScript (used on the "no access" screen). */
export async function POST(req: Request) {
  const supabase = await serverClient();
  await supabase.auth.signOut();
  const to = new URL(req.url).searchParams.get("to") === "signin" ? "/signin" : "/login";
  return NextResponse.redirect(new URL(to, req.url), { status: 303 });
}
