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

export function productOf(row: Row): Product | null {
  const asset = obj(row.item_card_displayed_asset), data = obj(row.item_data), basic = obj(row.item_basic);
  const shown = obj(data.item_card_display_price), counts = obj(data.item_card_display_sold_count), stars = obj(data.item_rating ?? row.item_rating);

  const name = str(asset.name, basic.name, row.title, row.name, row.product_name);
  // Shopee names an image by a code starting with its market; other sources give a full address.
  const picture = str(asset.image, basic.image, row.image, Array.isArray(row.images) ? row.images[0] : "", row.image_url);
  const market = /^my-/.test(picture) || str(row.country_code, row.country) === "my" ? "my" : "sg";
  const image = /^(sg|my|id|th|vn|ph|tw|br|cn)-[\w-]+$/.test(picture) ? `https://down-${market}.img.susercontent.com/file/${picture}_tn` : web(picture);

  // Shopee's own answers count money in hundred-thousandths; the seller centre list uses decimals.
  const money = (v: number) => {
    if (!v) return "";
    const amount = Number.isInteger(v) && v >= 100_000 || Object.keys(data).length ? v / 100_000 : v;
    return (market === "my" ? "RM" : "S$") + amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };
  const low = num(shown.price, row.min_price, row.price, basic.price), high = num(row.max_price);
  if (!name || (!image && !low)) return null;

  const price = high > low ? `${money(low)} – ${money(high)}` : money(low);
  const was = money(num(shown.strikethrough_price, row.price_before_discount));
  const off = num(shown.discount);
  const units = num(row.units_sold, row.sold, row.historical_sold);
  const sold = [str(counts.monthly_sold_count_text), str(counts.historical_sold_count_text)].filter(Boolean);
  const star = num(stars.rating_star, row.rating_star);
  const item = str(row.itemid, row.item_id), seller = str(row.shopid, row.shop_id);

  return {
    name, image, price, was: was === price ? "" : was, discount: off ? `-${off}%` : "",
    url: /^\d+$/.test(item) && /^\d+$/.test(seller)
      ? `https://${market === "my" ? "shopee.com.my" : "shopee.sg"}/product/${seller}/${item}`
      : web(str(row.product_url, row.url)),
    sold: sold.length ? sold : units ? [`${units.toLocaleString("en-US")} sold`] : [],
    rating: star ? star.toFixed(1) : "", ratings: num(Array.isArray(stars.rating_count) ? stars.rating_count[0] : 0),
    shop: str(obj(data.shop_data).shop_name, row.shop_name), location: str(asset.shop_location, row.shop_location),
    soldOut: data.is_sold_out === true || data.is_sold_out === "true",
  };
}
