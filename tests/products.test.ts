import { test } from "node:test";
import assert from "node:assert/strict";
import { detailOf, productOf } from "../src/lib/scraplex-api/products";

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

// Trimmed from a real answer of the product details API.
const details = { success: true, item: {
  title: "AMD Ryzen 5 5600", brand: "AMD", currency: "SGD", price: 16500000, price_min: 16500000, price_max: 16500000, price_before_discount: 16500000,
  item_id: 49267068891, shop_id: 1919582372, ctime: 1788156404, item_rating: 5, total_rating_count: 2, liked_count: 5,
  categories: [{ display_name: "Computers & Accessories" }, { display_name: "CPUs" }],
  product_images: ["sg-11134207-825b0-msjh96c6i51hcf"], product_description: "Zen 3\n6 Cores",
  models: [{ name: "Tray", price: 16500000, price_before_discount: 0, has_stock: true }],
  shop_name: "primepcpteltd", shop_rating: 4.961538, shop_followers: 55, shop_response_rate: 98,
} };

test("a product details answer becomes titled tables", () => {
  const d = detailOf(details)!;
  assert.equal(d.title, "AMD Ryzen 5 5600");
  assert.equal(d.price, "S$165.00");
  assert.equal(d.was, "");
  assert.equal(d.url, "https://shopee.sg/product/1919582372/49267068891");
  assert.deepEqual(d.images, ["https://down-sg.img.susercontent.com/file/sg-11134207-825b0-msjh96c6i51hcf"]);
  assert.deepEqual(d.product.slice(0, 3), [["Brand", "AMD"], ["Category", "Computers & Accessories › CPUs"], ["Rating", "★ 5.0 (2 ratings)"]]);
  assert.deepEqual(d.shop, [["Shop", "primepcpteltd"], ["Shop rating", "★ 5.0"], ["Followers", "55"], ["Response rate", "98%"]]);
  assert.deepEqual(d.variations, [{ name: "Tray", price: "S$165.00", was: "", inStock: true }]);
  assert.equal(d.description, "Zen 3\n6 Cores");
});

test("lists and search results are not product details", () => {
  assert.equal(detailOf({ success: true, items: [category] }), null);
  assert.equal(detailOf({ success: true, item: {} }), null);
});
