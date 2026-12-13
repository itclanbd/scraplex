import { json } from "@/lib/admin-api";
import { billingRoute, must, withUsers } from "@/lib/billing/admin";

export const GET = billingRoute("billing.view", async ({ db }) =>
  json(await withUsers(db, must(await db.from("credit_transactions").select("*").order("id", { ascending: false }).limit(200)) || [])));
