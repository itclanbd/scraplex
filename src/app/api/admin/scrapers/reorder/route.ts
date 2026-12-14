import { NextResponse } from "next/server";
import { isUuid } from "@/lib/account";
import { dbError, fail, json, purgeSite, requirePerm } from "@/lib/admin-api";
import { can } from "@/lib/permissions";

/* PUT /api/admin/scrapers/reorder { ids: string[] }: sets sort = 1..n in order. */
export async function PUT(req: Request) {
  const ctx = await requirePerm("scrapers.edit");
  if (ctx instanceof NextResponse) return ctx;

  const body = await req.json().catch(() => ({}));
  const ids = Array.isArray(body?.ids) ? body.ids.map(String) : [];
  if (!ids.length || ids.length > 500 || ids.some((id: string) => !isUuid(id)) || new Set(ids).size !== ids.length) {
    return fail("Send a valid list of scraper IDs.");
  }

  const { data: existing, error: fetchErr } = await ctx.supabase.from("scrapers").select("id, status").in("id", ids);
  if (fetchErr) return dbError(fetchErr);
  if (!existing || existing.length !== ids.length) return fail("One or more scrapers were not found.", 404);
  if (existing.some(r => r.status === "published") && !can(ctx.perms, "scrapers.publish")) {
    return fail("Your role can reorder drafts but not published scrapers.", 403);
  }

  const updates = await Promise.all(
    ids.map((id: string, index: number) => ctx.supabase.from("scrapers").update({ sort: index + 1 }).eq("id", id)),
  );
  const failed = updates.find(r => r.error);
  if (failed?.error) return dbError(failed.error);

  purgeSite();
  return json({ ok: true });
}
