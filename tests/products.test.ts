import { test } from "node:test";
import assert from "node:assert/strict";
import { productOf } from "../src/lib/scraplex-api/products";

// Trimmed from real answers of the category and seller centre APIs.
const category = {
  itemid: 7408050269, shopid: 190717739,
  item_data: {
    item_card_display_price: { price: 40000, strikethrough_price: 180000, discount: 78 },
    item_card_display_sold_count: { monthly_sold_count_text: "9k+ Sold/Month", historical_sold_count_text: "200k+ sold" },
    item_rating: { rating_star: 4.898469658743859, rating_count: [61566, 482] },
    shop_data: { shop_name: "SCT-Global SIM Card" }, is_sold_out: false,
  },
  item_card_displayed_asset: { name: "Malaysia eSIM", image: "sg-11134207-81zvo-mie3nj6wbev53c", shop_location: "SG" },
};
const seller = { itemid: 28435222713, shopid: 1510739102, title: "Bubble Wand", image: "my-11134207-7rdvc-mdbk6uao8m6ma2", price: 0.26, min_price: 0.26, max_price: 0.37, units_sold: 2003 };

test("a category item gives the few fields worth showing", () => {
  assert.deepEqual(productOf(category), {
    name: "Malaysia eSIM", image: "https://down-sg.img.susercontent.com/file/sg-11134207-81zvo-mie3nj6wbev53c_tn",
    url: "https://shopee.sg/product/190717739/7408050269", price: "S$0.40", was: "S$1.80", discount: "-78%",
    sold: ["9k+ Sold/Month", "200k+ sold"], rating: "4.9", ratings: 61566, shop: "SCT-Global SIM Card", location: "SG", soldOut: false,
  });
});

test("a seller centre item shows its price range and units sold, in ringgit for Malaysia", () => {
  const p = productOf(seller)!;
  assert.equal(p.price, "RM0.26 – RM0.37");
  assert.deepEqual(p.sold, ["2,003 sold"]);
  assert.equal(p.url, "https://shopee.com.my/product/1510739102/28435222713");
  assert.equal(p.was, "");
});

test("rows that aren't products are left to the table", () => {
  assert.equal(productOf({ success: true, message: "queued" }), null);
  assert.equal(productOf({ name: "a profile", status: "blocked" }), null);
});

test("only web images and links are used", () => {
  const p = productOf({ name: "x", price: 3, image: "javascript:alert(1)", url: "javascript:alert(1)" })!;
  assert.equal(p.image, "");
  assert.equal(p.url, "");
});
