import { NextResponse } from "next/server";
import { dbError, json, requireEditor } from "@/lib/admin-api";

export async function GET() {
  const ctx = await requireEditor(); if (ctx instanceof NextResponse) return ctx;
  const count = (t: string, f?: [string, string]) => {
    let q = ctx.supabase.from(t).select("*", { count: "exact", head: true });
    if (f) q = q.eq(f[0], f[1]);
    return q;
  };
  const res = await Promise.all([
    count("pages"), count("scrapers"), count("guides"), count("leads", ["status", "new"]), count("leads"),
    ctx.supabase.from("leads").select("id, created_at, name, email, sites, status").order("created_at", { ascending: false }).limit(5),
  ]);
  const err = res.find(r => r.error)?.error; if (err) return dbError(err);
  const [pages, scrapers, guides, newLeads, leads, recent] = res;
  return json({ pages: pages.count, scrapers: scrapers.count, guides: guides.count, new_leads: newLeads.count, leads: leads.count, recent_leads: recent.data });
}
