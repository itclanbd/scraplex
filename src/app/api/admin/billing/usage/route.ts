import { json } from "@/lib/admin-api";
import { billingRoute, must, withUsers } from "@/lib/billing/admin";

/* GET ?status=: the latest API calls, without their results. */
export const GET = billingRoute("billing.view", async ({ req, db }) => {
  const status = new URL(req.url).searchParams.get("status") || "";
  let q = db.from("usage_logs").select("id, user_id, operation, params, cost, records, status, http_status, error, duration_ms, created_at").order("created_at", { ascending: false }).limit(200);
  if (status) q = q.eq("status", status);
  return json(await withUsers(db, must(await q) || []));
});
