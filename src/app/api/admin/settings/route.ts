import { NextResponse } from "next/server";
import { dbError, fail, json, purgeSite, requirePerm } from "@/lib/admin-api";
import { seedSettings } from "@/lib/seed";
import { deepMerge, isPlainObject } from "@/lib/util";

export async function GET() {
  const ctx = await requirePerm("settings.view"); if (ctx instanceof NextResponse) return ctx;
  const { data, error } = await ctx.supabase.from("settings").select("data, updated_at").eq("id", 1).maybeSingle();
  if (error) return dbError(error);
  return json({ ...deepMerge(seedSettings, data?.data || {}), _updated_at: data?.updated_at || null });
}

export async function PUT(req: Request) {
  const ctx = await requirePerm("settings.edit"); if (ctx instanceof NextResponse) return ctx;
  const body = await req.json().catch(() => null);
  if (!isPlainObject(body)) return fail("Settings must be an object.");
  delete body._updated_at;
  const ga = String(body.ga_measurement_id || "").trim();
  if (ga && !/^G-[A-Z0-9]{4,}$/.test(ga)) return fail("The Google Analytics ID should look like G-XXXXXXXXXX.");
  const { data, error } = await ctx.supabase.from("settings").upsert({ id: 1, data: body }).select("data, updated_at").single();
  if (error) return dbError(error);
  purgeSite();
  return json({ ...deepMerge(seedSettings, data.data), _updated_at: data.updated_at });
}
