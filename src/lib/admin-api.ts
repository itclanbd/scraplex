import "server-only";
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { serverClient } from "./supabase/server";
import { hasSupabase } from "./supabase/env";
import { seedGuides, seedPages, seedScrapers } from "./seed";
import { ALL_PERMISSIONS, can, type Permission } from "./permissions";

/* Shared plumbing for /api/admin/*: auth check, column whitelists, errors, cache purge. */

type Supa = Awaited<ReturnType<typeof serverClient>>;
export type Ctx = { supabase: Supa; userId: string; email: string; role: string; perms: string[] };

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status });
export const fail = (message: string, status = 400) => NextResponse.json({ error: message }, { status });

/* Before supabase/migrations/0003_roles.sql runs there are no roles yet; keep the old meaning so nobody is locked out. */
const LEGACY: Record<string, string[]> = {
  admin: ["*"],
  editor: ALL_PERMISSIONS.filter(p => !p.startsWith("users.") && !p.startsWith("billing.") && p !== "roles.manage" && p !== "mail.manage"),
};

/** The signed-in user and their permissions, or an error response. */
export async function requireUser(): Promise<Ctx | NextResponse> {
  if (!hasSupabase) return fail("Supabase isn't configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.", 503);
  const supabase = await serverClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return fail("Sign in first.", 401);
  const [{ data: profile }, rpc] = await Promise.all([
    supabase.from("profiles").select("role").eq("id", user.id).maybeSingle(),
    supabase.rpc("my_permissions"),
  ]);
  let perms: string[];
  if (rpc.error) {
    if (!/my_permissions|PGRST202|42883/.test(`${rpc.error.code} ${rpc.error.message}`)) return fail(rpc.error.message, 500);
    perms = LEGACY[profile?.role || ""] || [];
  } else perms = (rpc.data as string[]) || [];
  if (!perms.length) return fail("Your account doesn't have CMS access.", 403);
  return { supabase, userId: user.id, email: user.email || "", role: profile?.role || "", perms };
}

const LABEL: Record<string, string> = {
  view: "see this", edit: "edit this", publish: "publish or change live items", delete: "delete this",
  upload: "upload files", manage: "manage this",
};
/** Signed-in user holding every listed permission, or an error response. */
export async function requirePerm(...needed: Permission[]): Promise<Ctx | NextResponse> {
  const ctx = await requireUser();
  if (ctx instanceof NextResponse) return ctx;
  const missing = needed.find(p => !can(ctx.perms, p));
  if (missing) return fail(`Your role doesn't allow you to ${LABEL[missing.split(".")[1]] || missing}.`, 403);
  return ctx;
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
const RESERVED = /^\/(admin|login|account|signin|signup|api|_next|scrapers\/.+|guides\/.+|sitemap\.xml|robots\.txt|favicon\.svg|assets|llms\.txt)(\/|$)/;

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
  if ("sort" in row) {
    const n = Number(row.sort);
    if (!Number.isFinite(n)) return "Order must be a number.";
    row.sort = Math.trunc(n);
  }
  return null;
}

export function dbError(e: { message: string; code?: string }) {
  if (e.code === "23505") return fail("Another item already uses that URL. Pick a different one.", 409);
  if (e.code === "42501") return fail("You don't have permission to do that.", 403);
  return fail(e.message, 400);
}

const LIST_COLS: Record<string, string> = {
  pages: "id, path, title, status, sort, noindex, updated_at",
  scrapers: "*",
  guides: "id, slug, title, status, date, scraper_slug, read_time, updated_at",
};
const ORDER: Record<string, [string, boolean]> = { pages: ["sort", true], scrapers: ["sort", true], guides: ["date", false] };

type Content = "pages" | "scrapers" | "guides";
const perm = (t: string, a: string) => `${t}.${a}` as Permission;
const NEEDS_PUBLISH = "Your role can edit drafts but not publish. Save it as a draft, and someone who can publish will put it live.";

/** GET (list) and POST (create) for a collection table. */
export function collection(table: Content) {
  return {
    async GET() {
      const ctx = await requirePerm(perm(table, "view")); if (ctx instanceof NextResponse) return ctx;
      const [col, asc] = ORDER[table];
      let q = ctx.supabase.from(table).select(LIST_COLS[table]).order(col, { ascending: asc });
      if (table === "scrapers") q = q.order("name", { ascending: true });
      const { data, error } = await q;
      return error ? dbError(error) : json(data);
    },
    async POST(req: Request) {
      const ctx = await requirePerm(perm(table, "edit")); if (ctx instanceof NextResponse) return ctx;
      const row = pick(table, await req.json().catch(() => ({})));
      const bad = validate(table, row, false); if (bad) return fail(bad);
      if (row.status === "published" && !can(ctx.perms, perm(table, "publish"))) return fail(NEEDS_PUBLISH, 403);
      const { data, error } = await ctx.supabase.from(table).insert(row).select().single();
      if (error) return dbError(error);
      purgeSite();
      return json(data, 201);
    },
  };
}

type IdCtx = { params: Promise<{ id: string }> };

/** GET, PUT and DELETE for one row by id. Anything live (before or after the change) also needs <table>.publish. */
export function item(table: Content | "leads") {
  const isContent = table !== "leads";
  const liveCheck = async (ctx: Ctx, id: string, next?: unknown) => {
    if (!isContent || can(ctx.perms, perm(table, "publish"))) return null;
    const { data } = await ctx.supabase.from(table).select("status").eq("id", id).maybeSingle();
    if (data?.status === "published" || next === "published") return fail(NEEDS_PUBLISH, 403);
    return null;
  };
  return {
    async GET(_req: Request, { params }: IdCtx) {
      const ctx = await requirePerm(perm(table, "view")); if (ctx instanceof NextResponse) return ctx;
      const { data, error } = await ctx.supabase.from(table).select("*").eq("id", (await params).id).maybeSingle();
      if (error) return dbError(error);
      return data ? json(data) : fail("Not found.", 404);
    },
    async PUT(req: Request, { params }: IdCtx) {
      const ctx = await requirePerm(perm(table, "edit")); if (ctx instanceof NextResponse) return ctx;
      const id = (await params).id;
      const row = pick(table, await req.json().catch(() => ({})));
      const bad = validate(table, row, true); if (bad) return fail(bad);
      const blocked = await liveCheck(ctx, id, row.status); if (blocked) return blocked;
      const { data, error } = await ctx.supabase.from(table).update(row).eq("id", id).select().maybeSingle();
      if (error) return dbError(error);
      if (!data) return fail("Not found, or your role can't change it.", 404);
      if (isContent) purgeSite();
      return json(data);
    },
    async DELETE(_req: Request, { params }: IdCtx) {
      const ctx = await requirePerm(perm(table, "delete")); if (ctx instanceof NextResponse) return ctx;
      const id = (await params).id;
      if (table === "pages") {
        const { data } = await ctx.supabase.from("pages").select("path").eq("id", id).maybeSingle();
        if (data && ["/", "/404"].includes(data.path)) return fail("The home page and the 404 page can't be deleted. Edit them instead.");
      }
      const blocked = await liveCheck(ctx, id); if (blocked) return blocked;
      const { error } = await ctx.supabase.from(table).delete().eq("id", id);
      if (error) return dbError(error);
      if (isContent) purgeSite();
      return json({ ok: true });
    },
  };
}
