import { test } from "node:test";
import assert from "node:assert/strict";
import { ApiError, createApiClient } from "../src/lib/scraplex-api/client";
import { operationByKey } from "../src/lib/scraplex-api/operations";

type Reply = Response | Error;
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
function fake(replies: Reply[]) {
  const calls: { url: string; auth: string }[] = [];
  const f = (async (url: string, init: RequestInit) => {
    calls.push({ url, auth: String((init.headers as Record<string, string>).authorization || "") });
    const r = replies.shift();
    if (!r) throw new Error("unexpected call");
    if (r instanceof Error) throw r;
    return r;
  }) as unknown as typeof fetch;
  return { f, calls };
}
const client = (replies: Reply[]) => {
  const { f, calls } = fake(replies);
  return { calls, api: createApiClient({ baseUrl: "http://api.test", email: "a@b.c", password: "password1", fetch: f, sleep: async () => {} }) };
};
const token = (t: string) => json({ email: "a@b.c", access_token: t });
const kind = (k: string) => (e: unknown) => e instanceof ApiError && e.kind === k;

test("logs in once and reuses the token", async () => {
  const { api, calls } = client([token("t1"), json({ n: 1 }), json({ n: 2 })]);
  await api.post("/x", {}); await api.post("/x", {});
  assert.deepEqual(calls.map(c => c.url), ["http://api.test/auth/login", "http://api.test/x", "http://api.test/x"]);
  assert.equal(calls[2].auth, "Bearer t1");
});

test("parallel first calls share one login", async () => {
  const { api, calls } = client([token("t1"), json({}), json({})]);
  await Promise.all([api.get("/a"), api.get("/b")]);
  assert.equal(calls.filter(c => c.url.endsWith("/auth/login")).length, 1);
});

test("signs in again after a 401", async () => {
  const { api, calls } = client([token("old"), json({ detail: "expired" }, 401), token("new"), json({ ok: 1 })]);
  assert.deepEqual(await api.post("/x", {}), { ok: 1 });
  assert.equal(calls[3].auth, "Bearer new");
});

test("retries connection failures and 502/503, then succeeds", async () => {
  const { api } = client([token("t"), new TypeError("fetch failed"), json({}, 503), json({ ok: 1 })]);
  assert.deepEqual(await api.post("/x", {}), { ok: 1 });
});

test("gives up after three tries", async () => {
  const { api, calls } = client([token("t"), json({}, 502), json({}, 502), json({}, 502)]);
  await assert.rejects(api.post("/x", {}), kind("upstream"));
  assert.equal(calls.length, 4);
});

test("does not retry timeouts, 4xx or 500", async () => {
  const timeout = Object.assign(new Error("timed out"), { name: "TimeoutError" });
  for (const [reply, k] of [[timeout, "timeout"], [json({ detail: "bad url" }, 422), "invalid"], [json({}, 500), "upstream"]] as const) {
    const { api, calls } = client([token("t"), reply]);
    await assert.rejects(api.post("/x", {}), kind(k));
    assert.equal(calls.length, 2);
  }
});

test("wrong credentials and missing configuration are reported as such", async () => {
  await assert.rejects(client([json({ detail: "nope" }, 401)]).api.get("/x"), kind("auth"));
  await assert.rejects(createApiClient({ baseUrl: "", email: "", password: "" }).get("/x"), kind("config"));
});

test("operation input is validated and priced by units", () => {
  const p = operationByKey("shopee_product")!, c = operationByKey("shopee_category_top")!, s = operationByKey("shopee_seller_top")!;
  assert.deepEqual(p.parse({ country: "sg", product_url: " https://shopee.sg/item-i.1.2 " }), { body: { country: "sg", product_url: "https://shopee.sg/item-i.1.2" }, units: 1 });
  assert.match((p.parse({ country: "sg", product_url: "https://shopee.com.my/x" }) as { error: string }).error, /shopee\.sg/);
  assert.match((p.parse({ country: "sg", product_url: "https://shopee.sg.evil.com/x" }) as { error: string }).error, /shopee\.sg/);
  assert.deepEqual(c.parse({ country: "my", category_id: "11027829", pages: "3" }), { body: { country: "my", category_id: "11027829", pages: 3 }, units: 3 });
  for (const pages of [0, 11, 1.5, "x"]) assert.ok("error" in c.parse({ country: "my", category_id: "1", pages }));
  assert.ok("error" in c.parse({ country: "th", category_id: "1", pages: 1 }));
  assert.deepEqual(s.parse({ country_code: "sg", l1_cat_id: "1", l2_cat_id: 2, l3_cat_id: 3 }), { body: { country_code: "sg", l1_cat_id: 1, l2_cat_id: 2, l3_cat_id: 3 }, units: 1 });
  assert.ok("error" in s.parse({ country_code: "sg", l1_cat_id: "", l2_cat_id: 2, l3_cat_id: 3 }));
});
