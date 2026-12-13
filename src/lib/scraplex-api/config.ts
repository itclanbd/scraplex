import "server-only";
import { createApiClient, type ApiClient } from "./client";
import type { ApiName } from "./operations";

/* Credentials and addresses come from the environment and stay on the server. */
const env = (k: string) => process.env[k]?.trim() || "";

export const apiConfig = () => ({
  product: env("SCRAPLEX_PRODUCT_API_URL"),
  seller: env("SCRAPLEX_SELLER_API_URL"),
  email: env("SCRAPLEX_API_EMAIL"),
  hasPassword: Boolean(env("SCRAPLEX_API_PASSWORD")),
});

const clients: Partial<Record<ApiName, ApiClient>> = {};

/** One client per API, so its sign-in token is reused while the server instance lives. */
export function apiClient(name: ApiName): ApiClient {
  const c = apiConfig();
  return (clients[name] ||= createApiClient({ baseUrl: c[name], email: c.email, password: env("SCRAPLEX_API_PASSWORD") }));
}
