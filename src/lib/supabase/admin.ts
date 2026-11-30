import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "./env";

const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
/** True when the server can use the secret key (needed to read mail settings when anonymous visitors submit the form). */
export const hasServiceKey = Boolean(SUPABASE_URL && KEY && !KEY.startsWith("your-"));

// supabase-js wants a WebSocket for realtime, which the server never uses; Node 20 has none built in.
class NoRealtime { constructor() { throw new Error("Realtime isn't used on the server."); } }

let client: SupabaseClient | null = null;

/** Client with the secret key: bypasses row-level security. Server code only, never sent to the browser. */
export function serviceClient(): SupabaseClient | null {
  if (!hasServiceKey) return null;
  if (!client) {
    client = createClient(SUPABASE_URL, KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
      ...(typeof globalThis.WebSocket === "undefined" ? { realtime: { transport: NoRealtime as any } } : {}),
    });
  }
  return client;
}
