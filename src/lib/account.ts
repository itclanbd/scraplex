import "server-only";
import { NextResponse } from "next/server";
import { fail } from "./admin-api";
import { BillingError } from "./billing/service";
import { hasSupabase } from "./supabase/env";
import { serverClient } from "./supabase/server";

/* Who is using the customer area. Any signed-in, active user has an account (staff too). */
export async function requireAccount() {
  if (!hasSupabase) return fail("Supabase isn't configured.", 503);
  const supabase = await serverClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return fail("Sign in first.", 401);
  const { data: profile } = await supabase.from("profiles").select("full_name, active, role").eq("id", user.id).maybeSingle();
  if (!profile) return fail("Your account isn't set up yet.", 403);
  if (!profile.active) return fail("This account is suspended.", 403);
  // supabase reads with the user's own rights (row-level security). Writes go through billing/service.
  return { supabase, userId: user.id, email: user.email || "", name: profile.full_name as string, staff: profile.role !== "none" };
}
export type AccountCtx = Exclude<Awaited<ReturnType<typeof requireAccount>>, NextResponse>;

/** Turns a BillingError thrown inside a route into its JSON answer. */
export function handled<A extends unknown[]>(fn: (...a: A) => Promise<Response>) {
  return async (...a: A) => {
    try { return await fn(...a); }
    catch (e) {
      if (e instanceof BillingError) return fail(e.message, e.status);
      console.error("[api]", e);
      return fail("Something went wrong. Please try again.", 500);
    }
  };
}

export const body = async (req: Request): Promise<Record<string, unknown>> => {
  const b = await req.json().catch(() => null);
  return b && typeof b === "object" ? (b as Record<string, unknown>) : {};
};
export const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
