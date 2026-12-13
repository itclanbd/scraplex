import { json } from "@/lib/admin-api";
import { billingRoute, must } from "@/lib/billing/admin";

/* GET ?q=: customers, newest first, with their balance. */
export const GET = billingRoute("billing.view", async ({ req, db }) => {
  const q = (new URL(req.url).searchParams.get("q") || "").replace(/[,()%*\\"]/g, "").trim().slice(0, 100);
  let query = db.from("profiles").select("id, email, full_name, active, created_at").eq("is_customer", true).eq("role", "none").order("created_at", { ascending: false }).limit(100);
  if (q) query = query.or(`email.ilike.%${q}%,full_name.ilike.%${q}%`);
  const people = must(await query) || [];
  const ids = people.map(p => p.id);
  const accounts = ids.length ? must(await db.from("credit_accounts").select("user_id, balance").in("user_id", ids)) || [] : [];
  const balance = new Map(accounts.map(a => [a.user_id, a.balance]));
  return json(people.map(p => ({ ...p, balance: balance.get(p.id) || 0 })));
});
