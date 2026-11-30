import "server-only";
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { serverClient } from "./supabase/server";
import { hasSupabase } from "./supabase/env";
import { seedGuides, seedPages, seedScrapers } from "./seed";

/* Shared plumbing for /api/admin/*: auth check, column whitelists, errors, cache purge. */

type Supa = Awaited<ReturnType<typeof serverClient>>;
export type Ctx = { supabase: Supa; userId: string; role: string };

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status });
export const fail = (message: string, status = 400) => NextResponse.json({ error: message }, { status });

/** Signed-in CMS user, or an error response. */
export async function requireEditor(): Promise<Ctx | NextResponse> {
  if (!hasSupabase) return fail("Supabase isn't configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.", 503);
  const supabase = await serverClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return fail("Sign in first.", 401);
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (!profile || !["admin", "editor"].includes(profile.role)) return fail("Your account doesn't have CMS access.", 403);
  return { supabase, userId: user.id, role: profile.role };
}

/** Every public page is cached; any CMS write refreshes them all (the site is small). */
export function purgeSite() {
  revalidatePath("/", "layout");
}

const SYSTEM = new Set(["id", "created_at", "updated_at"]);
const keysOf = (o: object) => Object.keys(o).filter(k => !SYSTEM.has(k));
export const COLUMNS: Record<string, string[]> = {
  pages: keysOf(seedPages[0]),
  scrapers: keysOf(seedScrapers[0]),
  guides: keysOf(seedGuides[0]),
  leads: ["status", "notes"],
};

/** Keep only writable columns. */
export function pick(table: string, body: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const k of COLUMNS[table] || []) if (k in body) out[k] = body[k];
  return out;
}

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const PATH = /^\/([a-z0-9]+(-[a-z0-9]+)*(\/[a-z0-9]+(-[a-z0-9]+)*)*)?$/;
const RESERVED = /^\/(admin|login|api|_next|scrapers\/.+|guides\/.+|sitemap\.xml|robots\.txt|favicon\.svg|assets|llms\.txt)(\/|$)/;

/** Returns an error message, or null when the row is fine. */
export function validate(table: string, row: Record<string, unknown>, partial: boolean): string | null {
  const need = (k: string) => !partial || k in row;
  if (table === "pages" && need("path")) {
    const p = String(row.path ?? "");
    if (!PATH.test(p)) return "The URL path must start with / and use lowercase letters, numbers and dashes, e.g. /pricing.";
    if (RESERVED.test(p)) return `${p} is used by the system. Pick another path.`;
  }
  if ((table === "scrapers" || table === "guides") && need("slug")) {
    if (!SLUG.test(String(row.slug ?? ""))) return "The slug must use lowercase letters, numbers and dashes, e.g. my-new-guide.";
  }
  if ("status" in row && table !== "leads" && !["published", "draft"].includes(String(row.status))) return "Status must be published or draft.";
  if (table === "pages" && "sections" in row && !Array.isArray(row.sections)) return "Sections must be a list.";
  if (table === "guides" && need("date") && !/^\d{4}-\d{2}-\d{2}$/.test(String(row.date ?? ""))) return "Pick a date for the guide.";
  return null;
}

export function dbError(e: { message: string; code?: string }) {
  if (e.code === "23505") return fail("Another item already uses that URL. Pick a different one.", 409);
  if (e.code === "42501") return fail("You don't have permission to do that.", 403);
  return fail(e.message, 400);
}

const LIST_COLS: Record<string, string> = {
  pages: "id, path, title, status, sort, noindex, updated_at",
  scrapers: "id, slug, name, status, sort, price, unit, icon_url, cat_name, updated_at",
  guides: "id, slug, title, status, date, scraper_slug, read_time, updated_at",
};
const ORDER: Record<string, [string, boolean]> = { pages: ["sort", true], scrapers: ["sort", true], guides: ["date", false] };

/** GET (list) and POST (create) for a collection table. */
export function collection(table: "pages" | "scrapers" | "guides") {
  return {
    async GET() {
      const ctx = await requireEditor(); if (ctx instanceof NextResponse) return ctx;
      const [col, asc] = ORDER[table];
      const { data, error } = await ctx.supabase.from(table).select(LIST_COLS[table]).order(col, { ascending: asc });
      return error ? dbError(error) : json(data);
    },
    async POST(req: Request) {
      const ctx = await requireEditor(); if (ctx instanceof NextResponse) return ctx;
      const row = pick(table, await req.json().catch(() => ({})));
      const bad = validate(table, row, false); if (bad) return fail(bad);
      const { data, error } = await ctx.supabase.from(table).insert(row).select().single();
      if (error) return dbError(error);
      purgeSite();
      return json(data, 201);
    },
  };
}

type IdCtx = { params: Promise<{ id: string }> };

/** GET, PUT and DELETE for one row by id. */
export function item(table: "pages" | "scrapers" | "guides" | "leads") {
  return {
    async GET(_req: Request, { params }: IdCtx) {
      const ctx = await requireEditor(); if (ctx instanceof NextResponse) return ctx;
      const { data, error } = await ctx.supabase.from(table).select("*").eq("id", (await params).id).maybeSingle();
      if (error) return dbError(error);
      return data ? json(data) : fail("Not found.", 404);
    },
    async PUT(req: Request, { params }: IdCtx) {
      const ctx = await requireEditor(); if (ctx instanceof NextResponse) return ctx;
      const row = pick(table, await req.json().catch(() => ({})));
      const bad = validate(table, row, true); if (bad) return fail(bad);
      const { data, error } = await ctx.supabase.from(table).update(row).eq("id", (await params).id).select().maybeSingle();
      if (error) return dbError(error);
      if (!data) return fail("Not found.", 404);
      if (table !== "leads") purgeSite();
      return json(data);
    },
    async DELETE(_req: Request, { params }: IdCtx) {
      const ctx = await requireEditor(); if (ctx instanceof NextResponse) return ctx;
      const id = (await params).id;
      if (table === "pages") {
        const { data } = await ctx.supabase.from("pages").select("path").eq("id", id).maybeSingle();
        if (data && ["/", "/404"].includes(data.path)) return fail("The home page and the 404 page can't be deleted. Edit them instead.");
      }
      const { error } = await ctx.supabase.from(table).delete().eq("id", id);
      if (error) return dbError(error);
      if (table !== "leads") purgeSite();
      return json({ ok: true });
    },
  };
}

/** Signed-in admin, or an error response. */
export async function requireAdmin(): Promise<Ctx | NextResponse> {
  const ctx = await requireEditor();
  if (ctx instanceof NextResponse) return ctx;
  return ctx.role === "admin" ? ctx : fail("Only admins can change this.", 403);
}
