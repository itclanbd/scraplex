import "server-only";
import { NextResponse } from "next/server";
import { handled } from "../account";
import { requirePerm, type Ctx } from "../admin-api";
import { billingDb, toBillingError } from "./service";

type Db = ReturnType<typeof billingDb>;
type Params = { params: Promise<Record<string, string>> };

/** A billing admin route: checks the permission, then hands over the secret-key client. */
export function billingRoute(perm: "billing.view" | "billing.manage", fn: (x: { req: Request; ctx: Ctx; db: Db; params: Record<string, string> }) => Promise<Response>) {
  return handled(async (req: Request, p: Params) => {
    const ctx = await requirePerm(perm); if (ctx instanceof NextResponse) return ctx;
    return fn({ req, ctx, db: billingDb(), params: (await p?.params) || {} });
  });
}

/** Query result or a readable error. */
export function must<T>(r: { data: T; error: { message: string; code?: string } | null }): T {
  if (r.error) throw toBillingError(r.error);
  return r.data;
}

/** Adds the owner's email and name to rows that have a user_id. */
export async function withUsers<T extends { user_id: string }>(db: Db, rows: T[]) {
  const ids = [...new Set(rows.map(r => r.user_id))];
  const people = ids.length ? must(await db.from("profiles").select("id, email, full_name").in("id", ids)) : [];
  const map = new Map((people || []).map(p => [p.id, p]));
  return rows.map(r => ({ ...r, email: map.get(r.user_id)?.email || "", full_name: map.get(r.user_id)?.full_name || "" }));
}
