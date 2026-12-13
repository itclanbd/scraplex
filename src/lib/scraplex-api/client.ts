/* HTTP client for one Scraplex API: signs in with an account (registering it first if asked to), keeps the token,
   applies timeouts and retries, and reports failures as ApiError. Knows nothing about credits. */

export type ApiErrorKind = "config" | "auth" | "timeout" | "network" | "upstream" | "invalid";

export class ApiError extends Error {
  constructor(public kind: ApiErrorKind, message: string, public status?: number) { super(message); this.name = "ApiError"; }
}

export interface ApiClientOptions {
  baseUrl: string; email: string; password: string;
  fetch?: typeof fetch; sleep?: (ms: number) => Promise<unknown>;
  /** Create the account when signing in is refused. */
  register?: boolean;
}

const ATTEMPTS = 3, RETRY_STATUS = new Set([502, 503, 504]);

export function createApiClient(o: ApiClientOptions) {
  const doFetch = o.fetch || fetch;
  const sleep = o.sleep || ((ms: number) => new Promise(r => setTimeout(r, ms)));
  const base = o.baseUrl.replace(/\/+$/, "");
  let token: Promise<string> | null = null;

  /** One request, retried only when it almost certainly never ran: no connection, or 502/503/504. */
  async function send(path: string, init: RequestInit, timeoutMs: number): Promise<Response> {
    for (let attempt = 1; ; attempt++) {
      try {
        const res = await doFetch(base + path, { ...init, cache: "no-store", signal: AbortSignal.timeout(timeoutMs) });
        if (!RETRY_STATUS.has(res.status) || attempt === ATTEMPTS) return res;
      } catch (e) {
        if ((e as Error).name === "TimeoutError" || (e as Error).name === "AbortError") throw new ApiError("timeout", "The API took too long to answer.");
        if (attempt === ATTEMPTS) throw new ApiError("network", "The API can't be reached right now.");
      }
      await sleep(500 * attempt);
    }
  }

  async function auth(path: "/auth/login" | "/auth/register") {
    const res = await send(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: o.email, password: o.password }) }, 15_000);
    const body = await res.json().catch(() => null);
    if (res.status >= 500) throw new ApiError("upstream", `The API failed (${res.status}).`, res.status);
    return { token: res.ok && body?.access_token ? String(body.access_token) : "", status: res.status };
  }
  async function login() {
    let r = await auth("/auth/login");
    if (!r.token && o.register) r = await auth("/auth/register");
    if (!r.token) throw new ApiError("auth", "Scraplex couldn't sign in to the API.", r.status);
    return r.token;
  }
  const getToken = () => (token ||= login().catch(e => { token = null; throw e; }));

  async function request<T>(method: "GET" | "POST", path: string, body?: unknown, timeoutMs = 30_000): Promise<T> {
    if (!base || !o.email || !o.password) throw new ApiError("config", "The API connection isn't configured on the server.");
    for (let fresh = false; ; fresh = true) {
      const used = getToken();
      const res = await send(path, {
        method,
        headers: { authorization: `Bearer ${await used}`, ...(body === undefined ? {} : { "content-type": "application/json" }) },
        body: body === undefined ? undefined : JSON.stringify(body),
      }, timeoutMs);
      if (res.status === 401 && !fresh) { if (token === used) token = null; continue; }
      const data = await res.json().catch(() => null);
      if (res.ok) {
        if (data === null) throw new ApiError("upstream", "The API sent an unreadable answer.", res.status);
        return data as T;
      }
      if (res.status === 401 || res.status === 403) throw new ApiError("auth", "The API refused Scraplex's sign-in.", res.status);
      const detail = typeof data?.detail === "string" ? data.detail
        : Array.isArray(data?.detail) ? data.detail.map((d: { msg?: string }) => d.msg).join("; ") : "";
      if (res.status >= 400 && res.status < 500) throw new ApiError("invalid", detail || "The API rejected the request.", res.status);
      throw new ApiError("upstream", detail || `The API failed (${res.status}).`, res.status);
    }
  }

  return {
    /** Signs in now, so a problem shows before anything else is sent. */
    async signIn(): Promise<void> {
      if (!base || !o.email || !o.password) throw new ApiError("config", "The API connection isn't configured on the server.");
      await getToken();
    },
    get: <T = unknown>(path: string, timeoutMs?: number) => request<T>("GET", path, undefined, timeoutMs),
    post: <T = unknown>(path: string, body: unknown, timeoutMs?: number) => request<T>("POST", path, body, timeoutMs),
    /** /health needs no sign-in. */
    async health(): Promise<boolean> {
      if (!base) return false;
      try { return (await send("/health", { method: "GET" }, 8_000)).ok; } catch { return false; }
    },
  };
}
export type ApiClient = ReturnType<typeof createApiClient>;
