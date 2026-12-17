/* Picks the few fields worth showing from a scraped product. Downloads still carry the whole answer. */
import { isRow, type Row } from "./records";

export interface Product {
  name: string; image: string; url: string; price: string; was: string; discount: string;
  sold: string[]; rating: string; ratings: number; shop: string; location: string; soldOut: boolean;
}

const obj = (v: unknown): Row => (isRow(v) ? v : {});
const str = (...v: unknown[]) => String(v.find(x => (typeof x === "string" && x.trim()) || typeof x === "number") ?? "").trim();
const num = (...v: unknown[]) => Number(v.find(x => Number(x) > 0) ?? 0);
const web = (v: string) => (/^https?:\/\//i.test(v) ? v : "");

/* Shopee names an image by a code starting with its market; other sources give a full address. */
const imageUrl = (v: string, market: string) => (/^(sg|my|id|th|vn|ph|tw|br|cn)-[\w-]+$/.test(v) ? `https://down-${market}.img.susercontent.com/file/${v}` : web(v));
const productUrl = (market: string, shop: string, item: string) =>
  /^\d+$/.test(item) && /^\d+$/.test(shop) ? `https://${market === "my" ? "shopee.com.my" : "shopee.sg"}/product/${shop}/${item}` : "";
const cash = (market: string, amount: number) => (amount ? (market === "my" ? "RM" : "S$") + amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "");
const range = (low: string, high: string) => (high && high !== low ? `${low} – ${high}` : low);

export interface ProductDetail {
  title: string; url: string; images: string[]; price: string; was: string;
  product: [string, string][]; shop: [string, string][];
  variations: { name: string; price: string; was: string; inStock: boolean }[];
  description: string;
}

/** The product details API answers with one `item`; its money is in hundred-thousandths. */
export function detailOf(result: unknown): ProductDetail | null {
  const i = obj(obj(result).item), title = str(i.title, i.name);
  if (!title) return null;
  const market = str(i.currency) === "MYR" ? "my" : "sg";
  const money = (v: unknown) => cash(market, num(v) / 100_000);
  const count = (v: unknown) => (num(v) ? num(v).toLocaleString("en-US") : "");
  const stars = (v: unknown) => (num(v) ? `★ ${num(v).toFixed(1)}` : "");
  const listed = (v: unknown) => (num(v) ? new Date(num(v) * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "");
  const filled = (rows: [string, string][]) => rows.filter(([, v]) => v);
  const list = (v: unknown) => (Array.isArray(v) ? v : []);

  const price = range(money(i.price_min ?? i.price), money(i.price_max));
  const was = range(money(i.price_min_before_discount ?? i.price_before_discount), money(i.price_max_before_discount));
  const rated = num(i.total_rating_count);
  const pictures = list(i.product_images).length ? list(i.product_images) : [i.product_image];

  return {
    title, price, was: was === price ? "" : was,
    url: productUrl(market, str(i.shop_id), str(i.item_id)),
    images: pictures.map(v => imageUrl(str(v), market)).filter(Boolean),
    product: filled([
      ["Brand", str(i.brand)],
      ["Category", list(i.categories).map(c => str(obj(c).display_name)).filter(Boolean).join(" › ")],
      ["Rating", stars(i.item_rating) + (rated && stars(i.item_rating) ? ` (${count(rated)} rating${rated === 1 ? "" : "s"})` : "")],
      ["Likes", count(i.liked_count)],
      ["Comments", count(i.cmt_count)],
      ["Listed", listed(i.ctime)],
    ]),
    shop: filled([
      ["Shop", str(i.shop_name)],
      ["Location", str(i.shop_location)],
      ["Address", str(i.shop_address)],
      ["Shop rating", stars(i.shop_rating)],
      ["Followers", count(i.shop_followers)],
      ["Products", count(i.shop_item_count)],
      ["Response rate", num(i.shop_response_rate) ? `${num(i.shop_response_rate)}%` : ""],
      ["Opened", listed(i.shop_ctime)],
    ]),
    variations: list(i.models).filter(isRow).map(m => {
      const now = money(m.price), before = money(m.price_before_discount);
      return { name: str(m.name, m.model_name) || "Standard", price: now, was: before === now ? "" : before, inStock: m.has_stock !== false };
    }),
    description: str(i.product_description, i.description),
  };
}

export function productOf(row: Row): Product | null {
  const asset = obj(row.item_card_displayed_asset), data = obj(row.item_data), basic = obj(row.item_basic);
  const shown = obj(data.item_card_display_price), counts = obj(data.item_card_display_sold_count), stars = obj(data.item_rating ?? row.item_rating);

  const name = str(asset.name, basic.name, row.title, row.name, row.product_name);
  const picture = str(asset.image, basic.image, row.image, Array.isArray(row.images) ? row.images[0] : "", row.image_url);
  const market = /^my-/.test(picture) || str(row.country_code, row.country) === "my" ? "my" : "sg";
  const full = imageUrl(picture, market), image = full && full !== web(picture) ? `${full}_tn` : full;

  // Shopee's own answers count money in hundred-thousandths; the seller centre list uses decimals.
  const money = (v: number) => {
    if (!v) return "";
    return cash(market, Number.isInteger(v) && v >= 100_000 || Object.keys(data).length ? v / 100_000 : v);
  };
  const low = num(shown.price, row.min_price, row.price, basic.price), high = num(row.max_price);
  if (!name || (!image && !low)) return null;

  const price = high > low ? range(money(low), money(high)) : money(low);
  const was = money(num(shown.strikethrough_price, row.price_before_discount));
  const off = num(shown.discount);
  const units = num(row.units_sold, row.sold, row.historical_sold);
  const sold = [str(counts.monthly_sold_count_text), str(counts.historical_sold_count_text)].filter(Boolean);
  const star = num(stars.rating_star, row.rating_star);
  const item = str(row.itemid, row.item_id), seller = str(row.shopid, row.shop_id);

  return {
    name, image, price, was: was === price ? "" : was, discount: off ? `-${off}%` : "",
    url: productUrl(market, seller, item) || web(str(row.product_url, row.url)),
    sold: sold.length ? sold : units ? [`${units.toLocaleString("en-US")} sold`] : [],
    rating: star ? star.toFixed(1) : "", ratings: num(Array.isArray(stars.rating_count) ? stars.rating_count[0] : 0),
    shop: str(obj(data.shop_data).shop_name, row.shop_name), location: str(asset.shop_location, row.shop_location),
    soldOut: data.is_sold_out === true || data.is_sold_out === "true",
  };
}
