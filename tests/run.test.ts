import { test } from "node:test";
import assert from "node:assert/strict";
import { runOperation, type UsageStore } from "../src/lib/billing/run";
import { ApiError } from "../src/lib/scraplex-api/client";

function store(replayed = false) {
  const log: unknown[][] = [];
  const usage = { id: "u1", status: "pending", cost: 1 } as any;
  const s: UsageStore = {
    start: async (...a) => { log.push(["start", ...a]); return { replayed, balance: 9, usage }; },
    finish: async (id, r) => { log.push(["finish", id, r.ok, r.error, r.records]); return { balance: r.ok ? 9 : 10, usage: { ...usage, status: r.ok ? "success" : "failed", error: r.error, result: r.result, records: r.records } }; },
  };
  return { s, log };
}
const input = { country: "sg", product_url: "https://shopee.sg/a-i.1.2" };
const key = "request-key-1";

test("charges, calls the API, then keeps the charge", async () => {
  const { s, log } = store();
  const r = await runOperation({ store: s, call: async () => ({ title: "x" }) }, "user", "shopee_product", input, key);
  assert.equal(r.status, 200);
  assert.deepEqual(log.map(l => l[0]), ["start", "finish"]);
  assert.equal(log[1][2], true);
});

test("bad input is refused before any charge", async () => {
  const { s, log } = store();
  const r = await runOperation({ store: s, call: async () => ({}) }, "user", "shopee_product", { country: "sg" }, key);
  assert.equal(r.status, 400); assert.equal(log.length, 0);
  assert.equal((await runOperation({ store: s, call: async () => ({}) }, "user", "nope", input, key)).status, 400);
  assert.equal((await runOperation({ store: s, call: async () => ({}) }, "user", "shopee_product", input, "")).status, 400);
});

for (const [name, call, message] of [
  ["an API error", async () => { throw new ApiError("timeout", "The API took too long.") }, /too long/],
  ["an unexpected error", async () => { throw new Error("secret stack detail") }, /^The request failed/],
  ["success: false", async () => ({ success: false, message: "blocked" }), /blocked/],
  ["an empty product list", async () => ({ items: [] }), /No results/],
] as const) {
  test(`refunds after ${name}`, async () => {
    const { s, log } = store();
    const r = await runOperation({ store: s, call }, "user", "shopee_product", input, key);
    assert.equal(r.status, 502);
    assert.equal(log[1][2], false);
    assert.match(String(log[1][3]), message);
  });
}

test("a repeated request key doesn't call the API again", async () => {
  const { s, log } = store(true);
  let called = 0;
  const r = await runOperation({ store: s, call: async () => ++called }, "user", "shopee_product", input, key);
  assert.equal(called, 0); assert.equal(log.length, 1); assert.equal(r.status, 409);
});

test("counts returned records for single and list results", async () => {
  const { s, log } = store();
  await runOperation({ store: s, call: async () => ({ title: "one" }) }, "user", "shopee_product", input, key);
  assert.equal(log[1][4], 1);

  const cat = store();
  await runOperation({ store: cat.s, call: async () => ({ items: [{ id: 1 }, { id: 2 }, { id: 3 }] }) }, "user", "shopee_category_top", { country: "sg", category_id: "123", pages: 1 }, key);
  assert.equal(cat.log[1][4], 3);
});
