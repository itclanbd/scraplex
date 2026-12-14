import assert from "node:assert/strict";
import { test } from "node:test";
import { priceLabel, resolveScraperCosting, rewriteGuideLinks, runLink, scraperCreditRate, unitLabel } from "../src/lib/site";
import { isCredits } from "../src/lib/billing/types";
import { reorderItems } from "../src/lib/util";
import type { Scraper, Settings } from "../src/lib/types";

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

test("record-based scraper costing resolves dynamically from cost_per_record or default", () => {
  const s = { ...ours, price: 1, unit: "10 products", cost_per_record: 0.3 } as Scraper;
  const resolved = resolveScraperCosting(s, 0.1);
  assert.equal(resolved.price, 0.3);
  assert.equal(resolved.unit, "product");
  assert.equal(priceLabel(resolved), "0.3 credit");
  assert.equal(unitLabel(resolved), "per product");
  assert.equal(scraperCreditRate(resolved), 0.3);

  const fallback = resolveScraperCosting({ ...ours, cost_per_record: null } as Scraper, 0.2);
  assert.equal(fallback.price, 0.2);
  assert.equal(priceLabel(fallback), "0.2 credit");

  const micro = resolveScraperCosting({ ...ours, cost_per_record: 0.005 } as Scraper, 0.1);
  assert.equal(micro.price, 0.005);
  assert.equal(priceLabel(micro), "0.005 credit");
  assert.equal(isCredits(0.005), true);
  assert.equal(isCredits(0.125), true);
  assert.equal(isCredits(0.0005), false);
});

test("reorderItems moves an item before or after a target item", () => {
  const list = [{ id: "a" }, { id: "b" }, { id: "c" }];
  assert.deepEqual(reorderItems(list, "a", "b", true).map(x => x.id), ["b", "a", "c"]);
  assert.deepEqual(reorderItems(list, "c", "a", false).map(x => x.id), ["c", "a", "b"]);
  assert.deepEqual(reorderItems(list, "a", "c", true).map(x => x.id), ["b", "c", "a"]);
  assert.deepEqual(reorderItems(list, "b", "b", false).map(x => x.id), ["a", "b", "c"]);
});

test("rewriteGuideLinks wraps bare tables for responsive scroll without double wrapping", () => {
  const bare = '<p>Hi</p><table><tr><td>A</td></tr></table>';
  assert.equal(rewriteGuideLinks(bare, []), '<p>Hi</p><div class="tbl"><table><tr><td>A</td></tr></table></div>');
  const wrapped = '<div class="tbl tbl-wrap"><table><tr><td>A</td></tr></table></div>';
  assert.equal(rewriteGuideLinks(wrapped, []), wrapped);
});
