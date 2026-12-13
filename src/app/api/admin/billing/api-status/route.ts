import { body } from "@/lib/account";
import { fail, json } from "@/lib/admin-api";
import { billingRoute } from "@/lib/billing/admin";
import { BillingError } from "@/lib/billing/service";
import { ApiError } from "@/lib/scraplex-api/client";
import { apiClient, apiConfig } from "@/lib/scraplex-api/config";

export const maxDuration = 60;
const say = (e: unknown) => (e instanceof ApiError ? e.message : "Couldn't be checked.");

/* GET: are both APIs up, can Scraplex sign in, and which Shopee profiles are blocked. */
export const GET = billingRoute("billing.view", async () => {
  const config = apiConfig();
  const apis = await Promise.all((["product", "seller"] as const).map(async name => {
    const api = apiClient(name), healthy = await api.health();
    let signed_in = false, problem = "", blocked: string[] = [], captcha: string[] = [];
    if (healthy) {
      try {
        const s = await api.get<{ blocked_profiles?: string[]; captcha_required_profiles?: string[] }>("/shopee-profiles-status", 10_000);
        signed_in = true; blocked = s.blocked_profiles || []; captcha = s.captcha_required_profiles || [];
      } catch (e) { problem = say(e); }
    } else problem = config[name] ? "No answer from the health check." : "No address set.";
    return { name, url: config[name], healthy, signed_in, problem, blocked, captcha };
  }));
  return json({ email: config.email, has_password: config.hasPassword, apis });
});

/* Maintenance jobs on the APIs. Staff only; customers can't reach these. */
const JOBS = {
  login_profiles: { path: "/login-shopee-profiles", apis: ["product", "seller"] },
  seller_scrape: { path: "/scrape-sellercenter-top-products", apis: ["seller"] },
  seller_refresh: { path: "/fetch-sellercenter-top-products-via-api", apis: ["seller"] },
} as const;

export const POST = billingRoute("billing.manage", async ({ req }) => {
  const b = await body(req);
  const job = JOBS[b.job as keyof typeof JOBS], api = b.api === "seller" ? "seller" : "product", country = String(b.country);
  if (!job || !(job.apis as readonly string[]).includes(api) || !["sg", "my"].includes(country)) return fail("Unknown job.");
  try { return json(await apiClient(api).post(job.path, { country }, 30_000)); }
  catch (e) { throw new BillingError(say(e), 502); }
});
