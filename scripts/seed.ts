/* Seed Supabase with the starting content and the default CMS user.

     npm run seed            create the admin user; fill empty tables (never overwrites CMS edits)
     npm run seed -- --force also overwrite existing pages, scrapers, guides, menus and settings
     npm run seed:sql        print the content as SQL instead (no user), e.g. for the SQL editor

   Reads .env.local: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME. */
import { existsSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { seedGuides, seedMenus, seedPages, seedScrapers, seedSettings } from "../src/lib/seed";

for (const f of [".env.local", ".env"]) if (existsSync(f)) process.loadEnvFile(f);

const args = new Set(process.argv.slice(2));
const strip = <T extends { id?: string }>(rows: T[]) => rows.map(({ id: _id, ...r }) => r);

const content = {
  settings: [{ id: 1, data: seedSettings }],
  menus: seedMenus.map(m => ({ key: m.key, name: m.name, items: m.items })),
  pages: strip(seedPages),
  scrapers: strip(seedScrapers),
  guides: strip(seedGuides),
};
const conflictKey: Record<string, string> = { settings: "id", menus: "key", pages: "path", scrapers: "slug", guides: "slug" };

/* ---------- SQL mode ---------- */
if (args.has("--sql")) {
  const lit = (v: unknown) =>
    v === null || v === undefined ? "null"
      : typeof v === "number" || typeof v === "boolean" ? String(v)
      : typeof v === "object" ? `'${JSON.stringify(v).replace(/'/g, "''")}'::jsonb`
      : `'${String(v).replace(/'/g, "''")}'`;
  const out = ["-- Scraplex starting content. Existing rows are left alone.", "begin;"];
  for (const [table, rows] of Object.entries(content)) {
    for (const row of rows as Record<string, unknown>[]) {
      const cols = Object.keys(row);
      out.push(`insert into public.${table} (${cols.join(", ")}) values (${cols.map(c => lit(row[c])).join(", ")}) on conflict (${conflictKey[table]}) do nothing;`);
    }
  }
  out.push("commit;");
  console.log(out.join("\n"));
  process.exit(0);
}

/* ---------- API mode ---------- */
const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key || /YOUR-PROJECT/.test(url) || /^your-/.test(key)) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local first (see .env.example).\n" +
    "The service role key is the secret key under Supabase > Project Settings > API Keys (it starts with sb_secret_, or eyJ for the legacy key).");
  process.exit(1);
}
if (key.startsWith("sb_publishable_")) {
  console.error("SUPABASE_SERVICE_ROLE_KEY holds the publishable key. Use the secret key (sb_secret_…) instead.");
  process.exit(1);
}
// supabase-js wants a WebSocket for realtime even though seeding never uses it. Node 22+ has one
// built in; on older Node, hand it a placeholder that fails loudly if anything ever tries to connect.
class NoRealtime {
  constructor() { throw new Error("Realtime isn't available in the seed script."); }
}
const db = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
  ...(typeof globalThis.WebSocket === "undefined" ? { realtime: { transport: NoRealtime as any } } : {}),
});
const force = args.has("--force");

async function seedAdmin() {
  const email = (process.env.ADMIN_EMAIL || "admin@scraplex.com").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || "ChangeMe-Scraplex-2026";
  const name = process.env.ADMIN_NAME || "Scraplex Admin";

  let userId: string | undefined;
  for (let page = 1; !userId; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    userId = data.users.find(u => u.email?.toLowerCase() === email)?.id;
    if (data.users.length < 200) break;
  }
  if (userId) {
    console.log(`Admin user ${email} already exists; password left unchanged.`);
  } else {
    const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: name } });
    if (error) throw error;
    userId = data.user.id;
    console.log(`Created admin user ${email} with the password from ADMIN_PASSWORD. Change it after signing in.`);
  }
  // The trigger makes the profile; make sure it exists and has the admin role.
  const { error } = await db.from("profiles").upsert({ id: userId, email, full_name: name, role: "admin", is_customer: false }, { onConflict: "id", ignoreDuplicates: false });
  if (error) throw error;
}

async function seedTable(table: keyof typeof content) {
  const rows = content[table] as Record<string, unknown>[];
  if (!force) {
    // A normal GET (not HEAD), so errors come back with a message.
    const { count, error, status } = await db.from(table).select("*", { count: "exact" }).limit(1);
    if (error) {
      if (!error.message) error.message = status === 401 || status === 403 ? `HTTP ${status}: the key was rejected. Check SUPABASE_SERVICE_ROLE_KEY.` : `HTTP ${status}`;
      const missing = /PGRST205|42P01/.test(String(error.code)) || /could not find the table|does not exist/i.test(error.message);
      const offline = /fetch failed|ENOTFOUND|ECONNREFUSED/i.test(error.message);
      const denied = String(error.code) === "42501";
      throw new Error(`${table}: ${error.message}` + (missing ? "\nRun supabase/migrations/0001_init.sql in the Supabase SQL editor first."
        : denied ? "\nRe-run the latest supabase/migrations/0001_init.sql in the Supabase SQL editor; it grants the table access the secret key needs."
        : offline ? "\nCan't reach Supabase. Check NEXT_PUBLIC_SUPABASE_URL in .env.local." : ""));
    }
    if (count) { console.log(`${table}: ${count} rows already there, skipped (use --force to overwrite).`); return; }
  }
  const { error } = await db.from(table).upsert(rows, { onConflict: conflictKey[table] });
  if (error) throw new Error(`${table}: ${error.message}`);
  console.log(`${table}: ${rows.length} rows ${force ? "written" : "added"}.`);
}

(async () => {
  try {
    for (const t of ["settings", "menus", "pages", "scrapers", "guides"] as const) await seedTable(t);
    await seedAdmin();
    console.log("\nDone. Start the site and sign in at /login.");
  } catch (e) {
    console.error("\nSeeding failed:", e instanceof Error ? e.message : e);
    process.exit(1);
  }
})();
