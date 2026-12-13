import assert from "node:assert/strict";
import { test } from "node:test";
import { priceLabel, runLink, unitLabel } from "../src/lib/site";
import type { Settings } from "../src/lib/types";

const settings = { apify_base: "https://apify.com/x/" } as Settings;
const apify = { slug: "a-scraper", apify_url: "", price: 0.5, unit: "ads", run_on_platform: false };
const ours = { slug: "shopee-scraper", apify_url: "https://apify.com/ignored", price: 1, unit: "product", run_on_platform: true };

test("an Apify scraper keeps its Apify link and dollar price", () => {
  assert.deepEqual(runLink(apify, settings, "Run on Apify"), { href: "https://apify.com/x/a-scraper", label: "Run on Apify", newTab: true });
  assert.equal(priceLabel(apify), "$0.50");
  assert.equal(unitLabel(apify), "per 1,000 ads");
});

test("a platform scraper says Try now, stays on the site and is priced in credits", () => {
  assert.deepEqual(runLink(ours, settings, "Run on Apify"), { href: "/account/run", label: "Try now", newTab: false });
  assert.equal(priceLabel(ours), "1 credit");
  assert.equal(priceLabel({ ...ours, price: 5 }), "5 credits");
  assert.equal(unitLabel(ours), "per product");
});
