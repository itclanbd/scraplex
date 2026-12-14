import "server-only";
import { cache } from "react";
import { hasSupabase } from "./supabase/env";
import { publicClient } from "./supabase/public";
import { seedGuides, seedMenus, seedPages, seedScrapers, seedSettings } from "./seed";
import { resolveScraperCosting } from "./site";
import { deepMerge } from "./util";
import type { Guide, Menu, Page, Scraper, Settings, SiteData } from "./types";

/* Public reads. Every function falls back to the bundled starting content when Supabase
   isn't configured, so the site builds and runs before the database exists. */

if (!hasSupabase && process.env.NODE_ENV === "production") {
  console.warn("[scraplex] NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY are not set: serving the bundled starting content.");
}

function fail(what: string, error: { message: string }): never {
  throw new Error(`Could not load ${what} from Supabase: ${error.message}`);
}

export const getSettings = cache(async (): Promise<Settings> => {
  if (!hasSupabase) return seedSettings;
  const { data, error } = await publicClient().from("settings").select("data").eq("id", 1).maybeSingle();
  if (error) fail("settings", error);
  // Missing keys (e.g. a template string added later) fall back to the defaults.
  return deepMerge(seedSettings, (data?.data as Partial<Settings>) || {});
});

export const getMenus = cache(async (): Promise<Record<string, Menu>> => {
  const list: Menu[] = hasSupabase
    ? await publicClient().from("menus").select("*").then(({ data, error }) => (error ? fail("menus", error) : (data as Menu[])))
    : seedMenus;
  return Object.fromEntries(list.map(m => [m.key, m]));
});

export const getDefaultCostPerRecord = cache(async (): Promise<number> => {
  if (!hasSupabase) return 0.1;
  const { data, error } = await publicClient().rpc("public_default_cost_per_record");
  if (error || data == null) return 0.1;
  const n = Number(data);
  return Number.isFinite(n) && n >= 0 ? n : 0.1;
});

export const getSignupCredits = cache(async (): Promise<number> => {
  if (!hasSupabase) return 10;
  const { data, error } = await publicClient().rpc("public_signup_credits");
  if (error || data == null) return 0;
  const n = Number(data);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 1000) / 1000 : 0;
});

export const getScrapers = cache(async (): Promise<Scraper[]> => {
  const defaultRate = await getDefaultCostPerRecord();
  if (!hasSupabase) return seedScrapers.map(s => resolveScraperCosting(s, defaultRate));
  const { data, error } = await publicClient().from("scrapers").select("*").eq("status", "published").order("sort").order("name");
  if (error) fail("scrapers", error);
  return (data as Scraper[]).map(s => resolveScraperCosting(s, defaultRate));
});

export const getGuides = cache(async (): Promise<Guide[]> => {
  const list = hasSupabase
    ? await publicClient().from("guides").select("*").eq("status", "published").order("date", { ascending: false })
        .then(({ data, error }) => (error ? fail("guides", error) : (data as Guide[])))
    : [...seedGuides].sort((a, b) => b.date.localeCompare(a.date));
  return list;
});

export const getPage = cache(async (path: string): Promise<Page | null> => {
  if (!hasSupabase) return seedPages.find(p => p.path === path) || null;
  const { data, error } = await publicClient().from("pages").select("*").eq("path", path).eq("status", "published").maybeSingle();
  if (error) fail(`page ${path}`, error);
  return (data as Page) || null;
});

export const getPagePaths = cache(async (): Promise<{ path: string; updated_at?: string; noindex: boolean }[]> => {
  if (!hasSupabase) return seedPages.map(p => ({ path: p.path, noindex: p.noindex }));
  const { data, error } = await publicClient().from("pages").select("path, updated_at, noindex").eq("status", "published");
  if (error) fail("page list", error);
  return data as { path: string; updated_at?: string; noindex: boolean }[];
});

export const getSiteData = cache(async (): Promise<SiteData> => {
  const [settings, menus, scrapers, guides] = await Promise.all([getSettings(), getMenus(), getScrapers(), getGuides()]);
  return { settings, menus, scrapers, guides };
});
