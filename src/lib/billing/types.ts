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
  id: number; user_id: string; type: "purchase" | "usage" | "usage_adjust" | "refund" | "signup_bonus" | "admin_add" | "admin_deduct";
  amount: number; balance_after: number; reason: string; payment_id: string | null; subscription_id: string | null; usage_id: string | null; created_at: string;
}
export interface Usage {
  id: string; user_id: string; operation: string; params: Record<string, unknown>; cost: number; records?: number | null;
  status: "pending" | "success" | "failed"; http_status: number | null; error: string; result?: unknown;
  duration_ms: number | null; created_at: string;
}
export interface OperationPrice {
  key: string; label: string; cost_per_unit: number; enabled: boolean;
  scraper_slug?: string | null; records_per_unit?: number; record_based?: boolean;
  cost_per_record?: number | null; scraper_name?: string; record_unit?: string;
}
export interface ScraperCosting {
  slug: string; name: string; short_name: string; unit: string;
  run_on_platform: boolean; cost_per_record: number | null; effective_cost_per_record: number;
}

export const TX_LABELS: Record<Transaction["type"], string> = {
  purchase: "Plan purchase", usage: "API call", usage_adjust: "Extra records", refund: "Refund", signup_bonus: "Welcome bonus", admin_add: "Added by admin", admin_deduct: "Removed by admin",
};

/** A subscription stays 'active' in the table until the next purchase, so check the date too. */
export const subState = (s: Pick<Subscription, "status" | "ends_at"> | null | undefined) =>
  !s ? "none" : s.status === "active" && new Date(s.ends_at).getTime() <= Date.now() ? "expired" : s.status;

/** Credits support up to three decimal places (e.g. 0.005 per record). */
export const roundCredits = (n: number) => Math.round(n * 1000) / 1000;
export const tenths = roundCredits;
export const isCredits = (n: number) => Number.isFinite(n) && Math.abs(n - roundCredits(n)) < 1e-9;
export const fmtCredits = (n: number | string) => roundCredits(Number(n) || 0).toLocaleString("en-US", { maximumFractionDigits: 3 });

export const money = (amount: number | string, currency: string) => `${currency} ${Number(amount).toFixed(2)}`;
export const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
export const stamp = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
