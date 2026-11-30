import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { covers } from "./permissions";

/* Rules shared by the user and role routes. */

export async function roleByKey(db: SupabaseClient, key: string) {
  const { data } = await db.from("roles").select("key, name, permissions, is_system").eq("key", key).maybeSingle();
  return data as { key: string; name: string; permissions: string[]; is_system: boolean } | null;
}

/** Other active users whose role holds everything. */
export async function otherActiveAdmins(db: SupabaseClient, exceptId: string) {
  const { data: admins } = await db.from("roles").select("key").contains("permissions", ["*"]);
  const keys = (admins || []).map(r => r.key as string);
  if (!keys.length) return 0;
  const { count } = await db.from("profiles").select("id", { count: "exact", head: true }).in("role", keys).eq("active", true).neq("id", exceptId);
  return count || 0;
}

/** Error message when the actor may not hand out or touch a role with these permissions. */
export function grantProblem(actorPerms: string[], rolePerms: string[] | undefined, what = "give out") {
  if (!rolePerms) return "That role doesn't exist.";
  return covers(actorPerms, rolePerms) ? null : `You can't ${what} a role with permissions your own role doesn't have.`;
}
