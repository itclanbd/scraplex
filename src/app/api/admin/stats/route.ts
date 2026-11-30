import { NextResponse } from "next/server";
import { dbError, json, requireUser } from "@/lib/admin-api";
import { can } from "@/lib/permissions";

/* Dashboard numbers. Each one is null when the user's role can't see that area. */
export async function GET() {
  const ctx = await requireUser(); if (ctx instanceof NextResponse) return ctx;
  const count = async (t: string, f?: [string, string]) => {
    let q = ctx.supabase.from(t).select("*", { count: "exact", head: true });
    if (f) q = q.eq(f[0], f[1]);
    const { count: n, error } = await q;
    if (error) throw error;
    return n ?? 0;
  };
  const leads = can(ctx.perms, "leads.view");
  try {
    const [pages, scrapers, guides, newLeads, recent] = await Promise.all([
      can(ctx.perms, "pages.view") ? count("pages") : null,
      can(ctx.perms, "scrapers.view") ? count("scrapers") : null,
      can(ctx.perms, "guides.view") ? count("guides") : null,
      leads ? count("leads", ["status", "new"]) : null,
      leads ? ctx.supabase.from("leads").select("id, created_at, name, email, sites, status").order("created_at", { ascending: false }).limit(5).then(r => { if (r.error) throw r.error; return r.data; }) : null,
    ]);
    return json({ pages, scrapers, guides, new_leads: newLeads, recent_leads: recent });
  } catch (e) {
    return dbError(e as { message: string; code?: string });
  }
}
