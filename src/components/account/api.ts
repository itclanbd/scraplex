"use client";
/* Calls to /api/account/*. */
export async function send<T = any>(path: string, method: "POST" | "PUT" | "DELETE" | "GET", body?: unknown): Promise<{ ok: boolean; status: number; data: T & { error?: string } }> {
  try {
    const res = await fetch("/api/account/" + path, {
      method, headers: body ? { "content-type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({ error: `Request failed (${res.status}).` }));
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: { error: "Connection lost. Check History before trying again." } as T & { error: string } };
  }
}
