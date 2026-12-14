/* Shapes shared by the public site, the CMS and the seed script.
   Columns mirror supabase/migrations/0001_init.sql. */

export type Status = "published" | "draft";

export interface Link {
  label: string;
  href: string;
  /** Button style: mark (yellow), ink (dark) or plain (outlined). */
  style?: "mark" | "ink" | "plain";
  newTab?: boolean;
}

export interface Tip {
  text: string;
  label?: string;
  href?: string;
}

export interface QA {
  q: string;
  a: string;
}

/* ---------- Menus ---------- */
export interface MenuItem {
  id: string;
  label: string;
  href: string;
  newTab?: boolean;
  /** Fill this item's children automatically from a collection. */
  source?: "" | "scrapers" | "guides";
  children?: MenuItem[];
}

export interface Menu {
  key: string;
  name: string;
  items: MenuItem[];
  updated_at?: string;
}

/* ---------- Pages ---------- */
export interface Section {
  id: string;
  type: string;
  enabled: boolean;
  /** Optional id for in-page links, e.g. "pricing" makes /#pricing work. */
  anchor?: string;
  /** On pages with section tips, Lex shows this tip while the section is on screen. */
  tip?: Tip | null;
  data: Record<string, any>;
}

export interface Page {
  id: string;
  path: string;
  title: string;
  status: Status;
  seo_title: string;
  seo_description: string;
  og_image: string;
  noindex: boolean;
  /** Lex's floating tip for the whole page. */
  tip: Tip | null;
  sections: Section[];
  sort: number;
  created_at?: string;
  updated_at?: string;
}

/* ---------- Scrapers ---------- */
export interface DemoData {
  input: { key: string; value: string }[];
  log: { line: string; count: number }[];
  cols: string[];
  /** Index of the highlighted column. */
  sel: number;
  /** Index of the column that wraps long text, or -1. */
  wrap: number;
  rows: string[][];
  result: string;
}

export interface Scraper {
  id: string;
  slug: string;
  status: Status;
  sort: number;
  no: string;
  cat: string;
  cat_name: string;
  name: string;
  short_name: string;
  calc_label: string;
  compare_label: string;
  short: string;
  price: number;
  unit: string;
  icon_url: string;
  apify_url: string;
  /** Run on Scraplex with credits ("Try now") instead of on Apify. */
  run_on_platform: boolean;
  /** Credits charged per scraped record when run on Scraplex (null = default rate). */
  cost_per_record?: number | null;
  intro: string;
  facts: { label: string; value: string }[];
  field_groups: { group: string; fields: string }[];
  inputs: { option: string; description: string }[];
  uses: { title: string; text: string }[];
  card_fields: string[];
  card_uses: { title: string; text: string }[];
  run_input: string;
  faq: QA[];
  related: string[];
  guide_group: string;
  calc_tip: string;
  demo: DemoData;
  seo_title: string;
  seo_description: string;
  created_at?: string;
  updated_at?: string;
}

/* ---------- Guides ---------- */
export interface Guide {
  id: string;
  slug: string;
  status: Status;
  scraper_slug: string;
  date: string;
  read_time: string;
  title: string;
  description: string;
  answer: string;
  cover_image: string;
  toc: { id: string; label: string }[];
  body: string;
  faq: QA[];
  cta: string;
  /** Per-guide overrides for the "Try the scraper" box. Empty values fall back to the guide templates. */
  cta_box: { hide: boolean; title: string; buttons: Link[] };
  seo_title: string;
  seo_description: string;
  created_at?: string;
  updated_at?: string;
}

/* ---------- Settings ---------- */
export interface ScraperTemplate {
  watch_label: string;
  apify_label: string;
  custom_label: string;
  custom_href: string;
  demo_eyebrow: string;
  demo_title: string;
  demo_lede: string;
  demo_note: string;
  output_eyebrow: string;
  output_title: string;
  output_lede: string;
  input_eyebrow: string;
  input_title: string;
  input_col_option: string;
  input_col_desc: string;
  dev_eyebrow: string;
  dev_title: string;
  dev_lede: string;
  uses_eyebrow: string;
  uses_title: string;
  faq_eyebrow: string;
  faq_title: string;
  general_faq_count: number;
  guides_label: string;
  billed_by: string;
  related_eyebrow: string;
  related_title: string;
  card_cta: string;
  band_title: string;
  band_text: string;
  tip: Tip;
}

export interface GuideTemplate {
  crumb: string;
  byline: string;
  updated_label: string;
  answer_label: string;
  cta_title: string;
  cta_default: string;
  cta_run: string;
  cta_watch: string;
  toc_label: string;
  related_title: string;
  box_demo: string;
  box_apify: string;
  side_title: string;
  side_text: string;
  side_button: Link;
  more_eyebrow: string;
  more_title: string;
  tip: Tip;
}

export interface Settings {
  site_name: string;
  brand_mark: string;
  site_url: string;
  apify_base: string;
  org_name: string;
  org_url: string;
  footer_tagline: string;
  /** Short HTML allowed (links). */
  footer_left: string;
  footer_right: string;
  footer_note: string;
  header_cta: Link;
  google_site_verification: string;
  ga_measurement_id: string;
  default_og_image: string;
  band: { title: string; text: string; buttons: Link[] };
  general_faq: QA[];
  templates: { scraper: ScraperTemplate; guide: GuideTemplate };
}

/* ---------- Leads, media, profiles ---------- */
export interface Lead {
  id: string;
  created_at: string;
  name: string;
  email: string;
  sites: string;
  fields: string;
  frequency: string;
  budget: string;
  page: string;
  status: "new" | "contacted" | "won" | "lost" | "spam";
  notes: string;
  /** "sent", "failed" or "" (email off or not set up). */
  email_status?: string;
  email_error?: string;
}

export interface MediaFile {
  name: string;
  path: string;
  url: string;
  size: number;
  type: string;
  created_at: string;
}

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  avatar_url: string;
  /** Key of a row in public.roles. */
  role: string;
  active?: boolean;
  created_at?: string;
  updated_at?: string;
}

/** Everything a page render needs besides the page itself. */
export interface SiteData {
  settings: Settings;
  menus: Record<string, Menu>;
  scrapers: Scraper[];
  guides: Guide[];
}
