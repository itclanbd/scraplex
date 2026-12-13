/* Rows of the tables in supabase/migrations/0007_credits.sql. */
export interface Plan {
  id: string; name: string; description: string; price: number; currency: string;
  billing_interval: "month" | "year"; credits: number; features: string[]; active: boolean; sort: number;
}
export interface Payment {
  id: string; user_id: string; plan_id: string; plan_name: string; credits: number; billing_interval: "month" | "year";
  amount: number; currency: string; provider: string; reference: string; note: string;
  status: "pending" | "confirmed" | "rejected" | "cancelled"; review_note: string; reviewed_at: string | null; created_at: string;
}
export interface Subscription {
  id: string; user_id: string; plan_id: string; plan_name: string;
  status: "active" | "expired" | "cancelled" | "replaced"; starts_at: string; ends_at: string; cancelled_at: string | null; created_at: string;
}
export interface Account { user_id: string; balance: number; purchased: number; consumed: number }
export interface Transaction {
  id: number; user_id: string; type: "purchase" | "usage" | "refund" | "admin_add" | "admin_deduct";
  amount: number; balance_after: number; reason: string; payment_id: string | null; subscription_id: string | null; usage_id: string | null; created_at: string;
}
export interface Usage {
  id: string; user_id: string; operation: string; params: Record<string, unknown>; cost: number;
  status: "pending" | "success" | "failed"; http_status: number | null; error: string; result?: unknown;
  duration_ms: number | null; created_at: string;
}
export interface OperationPrice { key: string; label: string; cost_per_unit: number; enabled: boolean }

export const TX_LABELS: Record<Transaction["type"], string> = {
  purchase: "Plan purchase", usage: "API call", refund: "Refund", admin_add: "Added by admin", admin_deduct: "Removed by admin",
};

/** A subscription stays 'active' in the table until the next purchase, so check the date too. */
export const subState = (s: Pick<Subscription, "status" | "ends_at"> | null | undefined) =>
  !s ? "none" : s.status === "active" && new Date(s.ends_at).getTime() <= Date.now() ? "expired" : s.status;

/** Credits go down to a tenth (1 credit covers 10 products). */
export const tenths = (n: number) => Math.round(n * 10) / 10;
export const isCredits = (n: number) => Number.isFinite(n) && Math.abs(n - tenths(n)) < 1e-9;

export const money = (amount: number | string, currency: string) => `${currency} ${Number(amount).toFixed(2)}`;
export const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
export const stamp = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
