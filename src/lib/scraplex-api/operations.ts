/* The API features Scraplex sells: form fields, input checks and endpoints.
   Plain data and functions, so the browser and the server share it. Prices live in the database. */

export type ApiName = "product" | "seller";

export interface Field { name: string; label: string; type: "country" | "url" | "number"; placeholder?: string; default?: string; help?: string }

export type Parsed = { body: Record<string, string | number>; units: number } | { error: string };

export interface Operation {
  key: string; title: string; description: string;
  api: ApiName; path: string; timeoutMs: number;
  /** What one unit of the price buys, e.g. "page". */
  unit: string;
  fields: Field[];
  parse(input: Record<string, unknown>): Parsed;
}

const COUNTRIES = { sg: "shopee.sg", my: "shopee.com.my" } as const;
export const COUNTRY_LABELS = { sg: "Singapore", my: "Malaysia" } as const;
export const MAX_PAGES = 10;

const text = (v: unknown) => String(v ?? "").trim();
const country = (v: unknown) => (text(v) === "sg" || text(v) === "my" ? (text(v) as keyof typeof COUNTRIES) : null);
const int = (v: unknown) => (/^\d{1,15}$/.test(text(v)) ? Number(text(v)) : NaN);
const COUNTRY: Field = { name: "country", label: "Country", type: "country", default: "sg" };

export const OPERATIONS: Operation[] = [
  {
    key: "shopee_product", title: "Shopee product details", description: "Everything about one product from its page link.",
    api: "product", path: "/get-product-details", timeoutMs: 120_000, unit: "product",
    fields: [COUNTRY, { name: "product_url", label: "Product link", type: "url", placeholder: "https://shopee.sg/...-i.123.456" }],
    parse(i) {
      const c = country(i.country);
      if (!c) return { error: "Pick Singapore or Malaysia." };
      const link = text(i.product_url);
      let host = "";
      try { const u = new URL(link); if (u.protocol === "https:") host = u.hostname.replace(/^www\./, ""); } catch { /* reported below */ }
      if (host !== COUNTRIES[c] || link.length > 2000) return { error: `Paste a product link that starts with https://${COUNTRIES[c]}/.` };
      return { body: { country: c, product_url: link }, units: 1 };
    },
  },
  {
    key: "shopee_category_top", title: "Shopee category top sales", description: "Best-selling products in a category, 60 per page.",
    api: "product", path: "/get-categorywise-top-sales", timeoutMs: 280_000, unit: "page",
    fields: [COUNTRY, { name: "category_id", label: "Category ID", type: "number", placeholder: "11027829" },
      { name: "pages", label: "Pages", type: "number", default: "1", help: `1 to ${MAX_PAGES}. Each page holds 60 products.` }],
    parse(i) {
      const c = country(i.country), id = text(i.category_id), pages = int(i.pages);
      if (!c) return { error: "Pick Singapore or Malaysia." };
      if (!/^\d{1,20}$/.test(id)) return { error: "The category ID is a number." };
      if (!(pages >= 1 && pages <= MAX_PAGES)) return { error: `Pages must be a whole number from 1 to ${MAX_PAGES}.` };
      return { body: { country: c, category_id: id, pages }, units: pages };
    },
  },
  {
    key: "shopee_seller_top", title: "Shopee seller centre top products", description: "The latest saved list of top products for a leaf category.",
    api: "seller", path: "/get-sellercenter-top-products", timeoutMs: 60_000, unit: "list",
    fields: [{ ...COUNTRY, name: "country_code" }, { name: "l1_cat_id", label: "Level 1 category ID", type: "number" },
      { name: "l2_cat_id", label: "Level 2 category ID", type: "number" }, { name: "l3_cat_id", label: "Level 3 category ID", type: "number" }],
    parse(i) {
      const c = country(i.country_code), ids = [int(i.l1_cat_id), int(i.l2_cat_id), int(i.l3_cat_id)];
      if (!c) return { error: "Pick Singapore or Malaysia." };
      if (ids.some(n => !(n >= 0))) return { error: "All three category IDs are numbers." };
      return { body: { country_code: c, l1_cat_id: ids[0], l2_cat_id: ids[1], l3_cat_id: ids[2] }, units: 1 };
    },
  },
];

export const operationByKey = (key: string) => OPERATIONS.find(o => o.key === key);
