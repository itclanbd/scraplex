import { json } from "@/lib/admin-api";
import { billingRoute, must } from "@/lib/billing/admin";

export const GET = billingRoute("billing.view", async ({ db }) => json(must(await db.from("api_operations").select("*").order("key"))));
