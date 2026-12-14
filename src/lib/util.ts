/* Small helpers shared by server and client code. */

export const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** "*word*" -> <tag>word</tag>, everything else escaped. */
export function inline(text: string, open = '<span class="hl">', close = "</span>") {
  return esc(text).replace(/\*([^*]+)\*/g, `${open}$1${close}`);
}

export const fmtNum = (n: number) => Math.round(n).toLocaleString("en-US");

export function fmtDate(d: string) {
  const [y, m, day] = d.slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, day)).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

/** Replace {key} placeholders. */
export const fill = (tpl: string, vars: Record<string, string>) => tpl.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));

export function isPlainObject(v: unknown): v is Record<string, any> {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

/** Merge b over a. Objects merge key by key; arrays and scalars from b replace a. */
export function deepMerge<T>(a: T, b: Partial<T>): T {
  if (!isPlainObject(a) || !isPlainObject(b)) return (b === undefined ? a : (b as T));
  const out: Record<string, any> = { ...a };
  for (const [k, v] of Object.entries(b)) {
    if (v === undefined || v === null) continue;
    out[k] = isPlainObject(v) && isPlainObject(out[k]) ? deepMerge(out[k], v) : v;
  }
  return out as T;
}

export const uid = () =>
  (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36)).slice(0, 12);

export const slugify = (s: string) =>
  s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);

/** Move item `fromId` before or after `toId` in a list. */
export function reorderItems<T extends { id: string }>(list: T[], fromId: string, toId: string, after: boolean): T[] {
  const fromIdx = list.findIndex(x => x.id === fromId);
  if (fromIdx < 0 || fromId === toId) return list;
  const item = list[fromIdx];
  const rest = list.filter((_, i) => i !== fromIdx);
  const toIdx = rest.findIndex(x => x.id === toId);
  if (toIdx < 0) return list;
  const insertAt = after ? toIdx + 1 : toIdx;
  return [...rest.slice(0, insertAt), item, ...rest.slice(insertAt)];
}
