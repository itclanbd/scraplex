import "server-only";
import { NextResponse } from "next/server";
import { redirect } from "next/navigation";
import { requireAccount } from "../account";
import { grantSignupCredits, rpc } from "./service";

/** The signed-in user for an account page. */
export async function pageAccount() {
  const ctx = await requireAccount();
  if (ctx instanceof NextResponse) redirect("/signin");
  // Grant registration bonus (if eligible) and return credits from calls that never finished.
  await Promise.all([
    grantSignupCredits(ctx.userId),
    rpc("reclaim_stale_usage", { p_user: ctx.userId }).catch(() => {}),
  ]);
  return ctx;
}

export function rows<T>(r: { data: unknown; error: { message: string } | null }): T[] {
  if (r.error) throw new Error(r.error.message);
  return (r.data || []) as T[];
}
