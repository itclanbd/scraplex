import { NextResponse } from "next/server";
import { dbError, fail, json, purgeSite, requirePerm } from "@/lib/admin-api";
import type { MenuItem } from "@/lib/types";

function clean(items: unknown, depth = 0): MenuItem[] | null {
  if (!Array.isArray(items) || depth > 2) return null;
  const out: MenuItem[] = [];
  for (const it of items) {
    if (!it || typeof it !== "object") return null;
    const x = it as Record<string, unknown>;
    const children = x.children === undefined ? [] : clean(x.children, depth + 1);
    if (children === null) return null;
    out.push({
      id: String(x.id || Math.random().toString(36).slice(2, 10)),
      label: String(x.label || "").slice(0, 120),
      href: String(x.href || "").slice(0, 500),
      newTab: !!x.newTab,
      source: (["scrapers", "guides"].includes(String(x.source)) ? x.source : "") as MenuItem["source"],
      children,
    });
  }
  return out;
}

export async function PUT(req: Request, { params }: { params: Promise<{ key: string }> }) {
  const ctx = await requirePerm("menus.edit"); if (ctx instanceof NextResponse) return ctx;
  const key = (await params).key;
  if (!/^[a-z0-9-]+$/.test(key)) return fail("Menu keys use lowercase letters, numbers and dashes.");
  const body = await req.json().catch(() => ({}));
  const items = clean(body.items);
  if (!items) return fail("Menu items are malformed (max three levels).");
  const { data, error } = await ctx.supabase.from("menus").upsert({ key, name: String(body.name || key), items }).select().single();
  if (error) return dbError(error);
  purgeSite();
  return json(data);
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ key: string }> }) {
  const ctx = await requirePerm("menus.edit"); if (ctx instanceof NextResponse) return ctx;
  const key = (await params).key;
  if (["header", "footer"].includes(key)) return fail("The header and footer menus can't be deleted.");
  const { error } = await ctx.supabase.from("menus").delete().eq("key", key);
  if (error) return dbError(error);
  purgeSite();
  return json({ ok: true });
}
