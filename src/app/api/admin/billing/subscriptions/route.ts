import { json } from "@/lib/admin-api";
import { billingRoute, must, withUsers } from "@/lib/billing/admin";

export const GET = billingRoute("billing.view", async ({ db }) =>
  json(await withUsers(db, must(await db.from("subscriptions").select("*").order("created_at", { ascending: false }).limit(200)) || [])));
