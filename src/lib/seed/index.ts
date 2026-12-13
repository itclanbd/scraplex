/* Starting content: everything the static site showed, in CMS form.
   Used by `npm run seed` to fill Supabase, and by the site itself when Supabase isn't configured yet.
   Markup in text fields: *word* = highlighted (titles) or bold (stats). */
import type { Guide, Menu, Page, Scraper, Section, Settings } from "../types";
import scrapersJson from "./scrapers.json";
import guidesJson from "./guides.json";

const sec = (id: string, type: string, data: Record<string, any>, extra: Partial<Section> = {}): Section =>
  ({ id, type, enabled: true, data, ...extra });

/* ---------- Settings ---------- */
export const seedSettings: Settings = {
  site_name: "Scraplex",
  brand_mark: "Sx",
  site_url: "",
  apify_base: "https://apify.com/itclan-bd/",
  org_name: "ITclan BD",
  org_url: "https://itclanbd.com",
  footer_tagline: "Ready-made scrapers you can run today, and custom data feeds built and maintained for you.",
  footer_left: 'Scraplex, a product of <a href="https://itclanbd.com" target="_blank" rel="noopener">ITclan BD</a>',
  footer_right: "Building data tools since 2016.",
  footer_note: "Daraz, YouTube, Google Maps, Facebook, LinkedIn and TikTok are trademarks of their owners. Scraplex is an independent tool and is not affiliated with them.",
  header_cta: { label: "Get a custom feed", href: "/custom", style: "mark" },
  google_site_verification: "PK_tRd7WuOCUDdievt8qqOQf_zm58DncDW0Tk0uQbTg",
  ga_measurement_id: "",
  default_og_image: "",
  band: {
    title: "Need a site we don't cover yet?",
    text: "Tell us the site and the fields you need. We send 100 sample rows before you pay for a build.",
    buttons: [
      { label: "Get a custom feed", href: "/custom", style: "mark" },
      { label: "Browse scrapers", href: "/#scrapers", style: "plain" },
    ],
  },
  general_faq: scrapersJson.general_faq.map(([q, a]) => ({ q, a })),
  templates: {
    scraper: {
      watch_label: "Watch it run",
      apify_label: "Run on Apify ↗",
      custom_label: "Get a custom version",
      custom_href: "/custom#quote",
      demo_eyebrow: "Live demo",
      demo_title: "Watch me run the {name}",
      demo_lede: "Every run has the same four steps: the input, the run, the results and the export. This demo uses sample data and replays on its own.",
      demo_note: "Sample data. Real runs return the same columns, up to thousands of rows.",
      output_eyebrow: "Output",
      output_title: "Data you get",
      output_lede: "Every result is one row with these fields, ready for CSV, Excel, JSON or Google Sheets.",
      input_eyebrow: "Input",
      input_title: "Input options",
      input_col_option: "Option",
      input_col_desc: "What it does",
      dev_eyebrow: "For developers",
      dev_title: "Run it from your code",
      dev_lede: "Python with the official Apify client. JavaScript and cURL work the same way.",
      uses_eyebrow: "Use cases",
      uses_title: "What people use it for",
      faq_eyebrow: "Questions",
      faq_title: "Questions about this scraper",
      general_faq_count: 2,
      guides_label: "Step-by-step guide",
      billed_by: "billed by Apify",
      related_eyebrow: "Related",
      related_title: "Other scrapers",
      card_cta: "See the live demo →",
      band_title: "Need more than this scraper gives you?",
      band_text: "Extra fields, a different site, or a daily feed into your database. We build it and keep it running.",
      tip: { text: "Want this data delivered on a schedule instead? We can run it for you.", label: "Get a custom version", href: "/custom#quote" },
    },
    guide: {
      crumb: "Guides",
      byline: "By the Scraplex team at ITclan BD",
      updated_label: "Updated",
      answer_label: "Short answer",
      cta_title: "Try the {name}",
      cta_default: "{price} {unit}. Runs on Apify, with a free plan to start.",
      cta_run: "Run on Apify",
      cta_watch: "Watch it run",
      toc_label: "On this page",
      related_title: "Related guides",
      box_demo: "See the live demo",
      box_apify: "Open on Apify ↗",
      side_title: "Rather not run it yourself?",
      side_text: "We build and run custom feeds, and fix them when the site changes. 100 sample rows first.",
      side_button: { label: "Get a custom feed", href: "/custom", style: "mark" },
      more_eyebrow: "Keep reading",
      more_title: "More guides",
      tip: { text: "Stuck on a step? I can run the {name} for you on a schedule.", label: "Get a custom feed", href: "/custom" },
    },
  },
};

/* ---------- Menus ---------- */
export const seedMenus: Menu[] = [
  {
    key: "header",
    name: "Header navigation",
    items: [
      { id: "h-demo", label: "Live demo", href: "/#demo" },
      { id: "h-scrapers", label: "Scrapers", href: "/scrapers" },
      { id: "h-pricing", label: "Pricing", href: "/#pricing" },
      { id: "h-custom", label: "Custom data", href: "/custom" },
      { id: "h-guides", label: "Guides", href: "/guides" },
      { id: "h-about", label: "About", href: "/about" },
    ],
  },
  {
    key: "footer",
    name: "Footer columns",
    items: [
      { id: "f-scrapers", label: "Scrapers", href: "", source: "scrapers", children: [] },
      {
        id: "f-product", label: "Product", href: "",
        children: [
          { id: "f-p1", label: "Live demo", href: "/#demo" },
          { id: "f-p2", label: "Pricing", href: "/#pricing" },
          { id: "f-p3", label: "Daraz markets", href: "/#markets" },
          { id: "f-p4", label: "Custom data feeds", href: "/custom" },
        ],
      },
      {
        id: "f-company", label: "Company", href: "",
        children: [
          { id: "f-c1", label: "About Scraplex", href: "/about" },
          { id: "f-c2", label: "Guides", href: "/guides" },
          { id: "f-c3", label: "Our Apify profile", href: "https://apify.com/itclan-bd", newTab: true },
          { id: "f-c4", label: "ITclan BD", href: "https://itclanbd.com", newTab: true },
        ],
      },
    ],
  },
];

/* ---------- Scrapers (content/scrapers.json + the demo data from demo.js) ---------- */
const DEMO: Record<string, Partial<Scraper>> = {
  "daraz-product-scraper": {
    unit: "results", calc_label: "Daraz Product", compare_label: "Daraz", guide_group: "daraz",
    calc_tip: "Tracking 1,000 Daraz products every day costs about $30 a month. Apify's free plan covers small test runs.",
    card_fields: ["title", "price", "discountPct", "sellerName", "rating", "soldCount", "inStock"],
    card_uses: [{ title: "Price monitoring", text: "Track competitor prices and discounts daily." }, { title: "Assortment gaps", text: "Find high sold counts with few sellers." }],
    demo: {
      input: [{ key: "country_domain", value: '"bd"' }, { key: "search_keywords", value: '["earbuds"]' }, { key: "sortBy", value: '"popularity"' }, { key: "maxProducts", value: "100" }],
      log: [{ line: "Opening daraz.com.bd", count: 0 }, { line: 'Searching "earbuds", by popularity', count: 0 }, { line: "Page 1 · 40 products", count: 40 }, { line: "Page 2 · 40 products", count: 80 }, { line: "Page 3 · 20 products", count: 100 }, { line: "Saved 100 products", count: 100 }],
      cols: ["title", "price", "originalPrice", "discountPct", "sellerName", "rating", "soldCount", "inStock"], sel: 1, wrap: -1,
      rows: [["Redmi Buds 6 Active Wireless Earbuds", "1849", "2499", "26", "Gadget Point BD", "4.8", "2.4K", "true"], ["Baseus Bowie E19 TWS Earbuds", "2150", "3200", "33", "Baseus Official Store", "4.7", "1.1K", "true"], ["QCY T13 ANC Bluetooth Earphones", "1990", "2790", "29", "QCY Bangladesh", "4.6", "860", "true"], ["Lenovo LP40 Pro TWS", "799", "1500", "47", "Tech Haven", "4.3", "5.2K", "true"], ["realme Buds T110", "2299", "2999", "23", "realme Flagship Store", "4.9", "640", "false"]],
      result: "100 products in local currency. The yellow column is price, in taka.",
    },
  },
  "daraz-product-review-scraper": {
    unit: "reviews", calc_label: "Daraz Product Review", compare_label: "Daraz Review", guide_group: "daraz",
    calc_tip: "A product with 2,000 reviews costs about $2 to export in full.",
    card_fields: ["reviewContent", "rating", "boughtDate", "likes", "images", "skuInfo"],
    card_uses: [{ title: "Quality alerts", text: "Pull 1 and 2 star reviews every week." }, { title: "Sentiment analysis", text: "Feed review text into AI or BI tools." }],
    demo: {
      input: [{ key: "urls", value: '["daraz.com.bd/products/…"]' }, { key: "country", value: '"BD"' }, { key: "sorting_order", value: "1  (most recent)" }, { key: "star_filter", value: "0  (all ratings)" }],
      log: [{ line: "Opening the product page", count: 0 }, { line: "Loading reviews, newest first", count: 0 }, { line: "Batch 1 · 100 reviews", count: 100 }, { line: "Batch 2 · 100 reviews", count: 200 }, { line: "Batch 3 · 48 reviews", count: 248 }, { line: "Saved 248 reviews", count: 248 }],
      cols: ["productTitle", "reviewerName", "rating", "reviewContent", "boughtDate", "likes"], sel: 2, wrap: 3,
      rows: [["Lenovo LP40 Pro TWS", "S***a", "5", "Sound is clear and the battery lasts two days. Arrived in 3 days.", "12 Oct 2026", "14"], ["Lenovo LP40 Pro TWS", "R***n", "4", "Good for the price. Bass is a bit low, mic works well on calls.", "09 Oct 2026", "6"], ["Lenovo LP40 Pro TWS", "T***r", "2", "Left earbud stopped charging after two weeks.", "04 Oct 2026", "21"], ["Lenovo LP40 Pro TWS", "N***m", "5", "Exactly as described. Box was sealed.", "30 Sep 2026", "3"]],
      result: "248 reviews with star ratings, full text, photos and votes.",
    },
  },
  "youtube-comments-scraper": {
    unit: "results", calc_label: "YouTube Comments", compare_label: "YouTube Comments", guide_group: "youtube",
    calc_tip: "Exporting 10,000 comments costs about $5. No YouTube API key needed.",
    card_fields: ["text", "likes", "replyCount", "author", "video views", "channel"],
    card_uses: [{ title: "Audience research", text: "Hear viewer questions in their own words." }, { title: "Influencer vetting", text: "Check an audience is real and engaged." }],
    demo: {
      input: [{ key: "video_urls", value: '["youtube.com/watch?v=…"]' }, { key: "sort_type", value: '"Top"' }, { key: "includeReplies", value: "true" }, { key: "max_comments", value: "500" }],
      log: [{ line: "Opening the video", count: 0 }, { line: "Loading Top comments", count: 0 }, { line: "Comments 1 to 100", count: 100 }, { line: "Replies · 36 found", count: 136 }, { line: "Video and channel details", count: 136 }, { line: "Saved 136 comments", count: 136 }],
      cols: ["author", "text", "likes", "publishedTime", "replyCount", "isReply"], sel: 2, wrap: 1,
      rows: [["@farhanreviews", "The battery test at 6:40 is what I came for.", "312", "2 weeks ago", "8", "false"], ["@mira.codes", "Can you compare this with last year's model?", "148", "2 weeks ago", "3", "false"], ["@techwithtanvir", "Same question, the old one had better mics.", "41", "13 days ago", "0", "true"], ["@nomadkate", "Bought it after this video. No regrets.", "97", "10 days ago", "1", "false"], ["@dhaka_daily", "Price in BD is 2,000 taka cheaper now.", "63", "6 days ago", "2", "false"]],
      result: "136 comments and replies. No YouTube API key needed.",
    },
  },
  "google-maps-scraper": {
    unit: "results", calc_label: "Google Maps", compare_label: "Google Maps", guide_group: "maps",
    calc_tip: "A list of 1,000 local businesses costs about $3, plus any reviews you include.",
    card_fields: ["name", "phone", "website", "rating", "opening hours", "popular times", "reviews"],
    card_uses: [{ title: "Local lead lists", text: "Businesses by type and city, with phones." }, { title: "Reputation monitoring", text: "Track ratings and new reviews." }],
    demo: {
      input: [{ key: "searchTerms", value: '["dentist"]' }, { key: "locationQuery", value: '"Austin, TX"' }, { key: "maxPlacesPerSearch", value: "20" }, { key: "maxReviewsPerPlace", value: "20" }],
      log: [{ line: 'Searching "dentist" in Austin, TX', count: 0 }, { line: "Found 20 places", count: 20 }, { line: "Reading phones, hours, websites", count: 20 }, { line: "Reviews · 200 collected", count: 220 }, { line: "Reviews · 400 collected", count: 420 }, { line: "Saved 20 places, 400 reviews", count: 420 }],
      cols: ["name", "category", "rating", "reviewCount", "phone", "website"], sel: 4, wrap: -1,
      rows: [["Bright Smile Dental Austin", "Dentist", "4.9", "612", "(512) 555-0143", "brightsmile-example.com"], ["Congress Avenue Dental", "Cosmetic dentist", "4.8", "388", "(512) 555-0178", "congressdental-example.com"], ["Barton Creek Family Dentistry", "Dentist", "4.7", "1,024", "(512) 555-0121", "bartoncreek-example.com"], ["Mueller Kids Dental", "Pediatric dentist", "5.0", "209", "(512) 555-0195", "muellerkids-example.com"], ["South Lamar Dental Studio", "Dentist", "4.6", "157", "(512) 555-0162", "southlamar-example.com"]],
      result: "20 dentists with phones and websites, plus 400 reviews nested inside.",
    },
  },
  "facebook-ads-library-scraper": {
    unit: "ads", calc_label: "Facebook Ads", compare_label: "Facebook Ads", guide_group: "",
    calc_tip: "Pulling 1,000 competitor ads costs about $1.",
    card_fields: ["page_name", "ad_text", "headline", "cta", "start_date", "platforms", "landing_page_url"],
    card_uses: [{ title: "Competitor research", text: "See what a brand is advertising right now." }, { title: "Creative swipe file", text: "Collect copy, headlines and media." }],
    demo: {
      input: [{ key: "queries", value: "[\"running shoes\"]" }, { key: "country", value: "\"US\"" }, { key: "activeStatus", value: "\"active\"" }, { key: "maxAdsPerQuery", value: "100" }],
      log: [{ line: "Opening the Ads Library", count: 0 }, { line: "Searching \"running shoes\" in US", count: 0 }, { line: "First page · 30 ads", count: 30 }, { line: "Scrolling · 60 ads", count: 60 }, { line: "Scrolling · 100 ads", count: 100 }, { line: "Saved 100 ads", count: 100 }],
      cols: ["page_name", "headline", "cta", "start_date", "platforms", "status"], sel: 1, wrap: 1,
      rows: [["Stride Lab", "The daily trainer, now 20% lighter", "Shop now", "2026-11-02", "facebook, instagram", "active"], ["Northpeak Running", "Trail shoes built for wet ground", "Shop now", "2026-10-19", "instagram", "active"], ["Pace & Co", "Free returns on every first pair", "Learn more", "2026-10-27", "facebook", "active"], ["Kite Athletics", "Winter sale ends Sunday", "Shop now", "2026-11-15", "facebook, instagram, messenger", "active"], ["Loop Footwear", "Find your fit in two minutes", "Sign up", "2026-09-30", "instagram, threads", "active"]],
      result: "100 active ads with their copy, buttons, start dates and platforms.",
    },
  },
  "linkedin-ad-scraper": {
    unit: "ads", calc_label: "LinkedIn Ads", compare_label: "LinkedIn Ads", guide_group: "",
    calc_tip: "Pulling 1,000 competitor ads costs about $1.",
    card_fields: ["advertiserName", "headline", "ctaLabel", "destinationUrl", "paidBy", "impressions", "targeting"],
    card_uses: [{ title: "Competitor monitoring", text: "Catch new B2B campaigns early." }, { title: "Sales prospecting", text: "Find companies that are advertising now." }],
    demo: {
      input: [{ key: "advertisers", value: "[\"Northwind Analytics\"]" }, { key: "countries", value: "[\"DE\"]" }, { key: "scrapeAdDetails", value: "true" }, { key: "maxResultsPerSearch", value: "50" }],
      log: [{ line: "Opening the Ad Library", count: 0 }, { line: "Searching advertiser \"Northwind Analytics\"", count: 0 }, { line: "Page 1 · 24 ads", count: 24 }, { line: "Page 2 · 24 ads", count: 48 }, { line: "Reading ad details", count: 50 }, { line: "Saved 50 ads", count: 50 }],
      cols: ["advertiserName", "headline", "format", "ctaLabel", "impressions", "runStartDate"], sel: 1, wrap: 1,
      rows: [["Northwind Analytics", "Close your books 40% faster", "single_image", "Request demo", "100k-150k", "2026-10-06"], ["Northwind Analytics", "The finance team's guide to automation", "document", "Download", "10k-50k", "2026-10-14"], ["Northwind Analytics", "See reconciliation run itself", "video", "Learn more", "50k-100k", "2026-11-03"], ["Northwind Analytics", "Five reports your CFO wants weekly", "carousel", "Learn more", "5k-10k", "2026-11-10"]],
      result: "50 ads with copy, buttons, impressions and run dates (shown for EU ads).",
    },
  },
  "tiktok-ads-library-scraper": {
    unit: "ads", calc_label: "TikTok Ads", compare_label: "TikTok Ads", guide_group: "",
    calc_tip: "Pulling 1,000 competitor ads costs about $0.39.",
    card_fields: ["Advertiser Name", "Ad Title", "Ad Dates", "Ad Audience", "Video 1", "Image 1"],
    card_uses: [{ title: "Creative inspiration", text: "Collect video ads from your industry." }, { title: "Ad monitoring", text: "Catch a brand's new ads on a schedule." }],
    demo: {
      input: [{ key: "target", value: "\"running shoes\"" }, { key: "region", value: "\"DE\"" }, { key: "status", value: "\"active\"" }, { key: "limit", value: "70" }],
      log: [{ line: "Opening the TikTok Ads Library", count: 0 }, { line: "Searching \"running shoes\" in DE", count: 0 }, { line: "This month · 28 ads", count: 28 }, { line: "Last month · 52 ads", count: 52 }, { line: "Earlier · 70 ads", count: 70 }, { line: "Saved 70 ads", count: 70 }],
      cols: ["Advertiser Name", "Ad Title", "FirstShown", "LastShown", "Ad Audience"], sel: 4, wrap: 1,
      rows: [["Stride Lab GmbH", "Lighter on every kilometre", "2026-11-04", "2026-12-01", "10K-100K"], ["Northpeak Running", "Wet trail? Keep going.", "2026-11-12", "2026-12-02", "100K-200K"], ["Pace & Co", "Free returns on your first pair", "2026-11-18", "2026-12-01", "1K-10K"], ["Kite Athletics", "Winter drop is live", "2026-11-25", "2026-12-02", "10K-100K"], ["Loop Footwear", "Find your fit in two minutes", "2026-10-29", "2026-11-30", "0-1K"]],
      result: "70 ads with their text, shown dates and audience size.",
    },
  },
};

export const seedScrapers: Scraper[] = scrapersJson.scrapers.map((s, i) => {
  const extra = DEMO[s.slug] || {};
  return {
    id: "",
    slug: s.slug,
    status: "published",
    sort: i + 1,
    no: s.no,
    cat: s.cat,
    cat_name: s.catName,
    name: s.name,
    short_name: s.name.replace(" Places & Reviews", ""),
    calc_label: extra.calc_label || s.name.replace(" Scraper", ""),
    compare_label: extra.compare_label || s.name.replace(" Scraper", ""),
    short: s.short,
    price: parseFloat(s.price.replace("$", "")),
    unit: extra.unit || "results",
    icon_url: `/assets/icons/${s.slug}.webp`,
    run_on_platform: false, apify_url: "",
    intro: s.intro,
    facts: s.facts.map(([label, value]) => ({ label, value })),
    field_groups: s.fields.map(([group, fields]) => ({ group, fields })),
    inputs: s.inputs.map(([option, description]) => ({ option, description })),
    uses: s.uses.map(([title, text]) => ({ title, text })),
    card_fields: extra.card_fields || [],
    card_uses: extra.card_uses || [],
    run_input: s.run,
    faq: s.faq.map(([q, a]) => ({ q, a })),
    related: s.related,
    guide_group: extra.guide_group || "",
    calc_tip: extra.calc_tip || "",
    demo: extra.demo!,
    seo_title: "",
    seo_description: "",
  };
});

/* ---------- Guides (content/guides.json) ---------- */
const GUIDE_SEO: Record<string, { seo_title: string; seo_description: string }> = {
  "scrape-daraz-product-data": {
    seo_title: "How to Scrape Daraz Product Data: CSV & Excel",
    seo_description: "Learn how to scrape Daraz product data across five markets. Collect prices, sellers, ratings and stock by keyword or category, then export to CSV or Excel.",
  },
};

export const seedGuides: Guide[] = (guidesJson as any[]).map(g => ({
  id: "",
  slug: g.slug,
  status: "published",
  scraper_slug: g.scraper,
  date: g.date,
  read_time: g.read,
  title: g.title,
  description: g.desc,
  answer: g.answer,
  cover_image: "",
  toc: (g.toc as [string, string][]).map(([id, label]) => ({ id, label })),
  body: g.body,
  faq: (g.faq as [string, string][]).map(([q, a]) => ({ q, a })),
  cta: g.cta || "",
  cta_box: { hide: false, title: "", buttons: [] },
  seo_title: GUIDE_SEO[g.slug]?.seo_title || "",
  seo_description: GUIDE_SEO[g.slug]?.seo_description || "",
}));

/* ---------- Pages ---------- */
const pipelineNodes = {
  in_label: "Your source",
  inputs: [{ icon: "RE", label: "Real estate listings" }, { icon: "TR", label: "Travel and hotel prices" }, { icon: "AU", label: "Car marketplaces" }, { icon: "SC", label: "Seller catalogs" }],
  engine_title: "Scraplex",
  engine_sub: "build · run · maintain",
  out_label: "Delivered to",
  outputs: [{ icon: "GS", label: "Google Sheets" }, { icon: "DB", label: "Your database" }, { icon: "{}", label: "JSON API" }, { icon: "@", label: "Email or Slack alerts" }],
};

const page = (p: Partial<Page> & Pick<Page, "path" | "title" | "sections">): Page => ({
  id: "", status: "published", seo_title: "", seo_description: "", og_image: "", noindex: false, tip: null, sort: 0, ...p,
});

export const seedPages: Page[] = [
  page({
    path: "/", title: "Home", sort: 1,
    seo_title: "Scraplex | Web scrapers and custom data feeds",
    seo_description: "Ready-made scrapers for Daraz, YouTube, Google Maps and ad libraries, plus custom data feeds by ITclan BD. Watch each one run live.",
    sections: [
      sec("home-hero", "home_hero", {
        say: "Hi, I'm Lex. Watch me read this page for you.",
        title: "Point me at a website. I'll hand you a *spreadsheet*.",
        lede: "Scraplex runs ready-made scrapers for Daraz, YouTube, Google Maps and the Facebook, LinkedIn and TikTok ad libraries, and builds custom data feeds for any other site. You get clean rows in CSV, Excel, JSON or Google Sheets.",
        buttons: [{ label: "Watch a scraper run", href: "#demo", style: "mark" }, { label: "Browse scrapers", href: "#scrapers", style: "plain" }],
        stats: ["*{count}* ready scrapers", "*5* Daraz markets", "from *$0.39* per 1,000 rows", "building since *2016*"],
        scene_url: "daraz.com.bd/catalog/?q=",
        scene_keyword: "earbuds",
        scene_file: "dataset · daraz-earbuds.csv",
        currency: "৳",
        columns: ["title", "price", "discountPct", "sellerName", "rating", "soldCount"],
        products: [
          { title: "Redmi Buds 6 Active", price: 1849, discount: 26, seller: "Gadget Point BD", rating: "4.8", sold: "2.4K" },
          { title: "Baseus Bowie E19 TWS", price: 2150, discount: 33, seller: "Baseus Official", rating: "4.7", sold: "1.1K" },
          { title: "QCY T13 ANC", price: 1990, discount: 29, seller: "QCY Bangladesh", rating: "4.6", sold: "860" },
          { title: "Lenovo LP40 Pro TWS", price: 799, discount: 47, seller: "Tech Haven", rating: "4.3", sold: "5.2K" },
          { title: "realme Buds T110", price: 2299, discount: 23, seller: "realme Flagship", rating: "4.9", sold: "640" },
          { title: "Anker Soundcore R50i", price: 2190, discount: 24, seller: "Anker Bangladesh", rating: "4.7", sold: "1.9K" },
        ],
        lines: [
          "Reading daraz.com.bd for \"earbuds\". One product at a time.",
          "I grab the title, price, discount, seller, rating and sold count.",
          "Done. 6 clean rows, ready for Excel or Google Sheets.",
        ],
        exports: ["CSV", "Excel", "JSON", "Google Sheets"],
      }, { anchor: "hero" }),
      sec("home-demo", "demo_studio", {
        eyebrow: "Live demo",
        title: "Pick a scraper. I'll run it while you watch.",
        lede: "Every run has the same four steps. You fill in the input, press Start, read the results and export them. Here I do all four for you.",
        note: "Sample data. Real runs return the same columns.",
      }, { anchor: "demo", tip: { text: "Pick any scraper on the left. I'll run it start to finish." } }),
      sec("home-catalog", "scraper_catalog", {
        eyebrow: "The catalog",
        title: "{count} scrapers, ready to run today",
        lede: "Each one runs on Apify. Make a free account, fill in the input and press Start. You pay per result, and Apify bills you directly.",
        see_label: "See it run",
        apify_label: "Open on Apify ↗",
        request_title: "Need a site that isn't here?",
        request_text: "Tell us the site and the fields. We'll quote a custom scraper.",
        request_button: { label: "Request a scraper", href: "/custom#quote", style: "mark" },
      }, { anchor: "scrapers", tip: { text: "Every one is ready on Apify today. Tap \"See it run\" on any card." } }),
      sec("home-markets", "markets", {
        eyebrow: "Daraz, all five storefronts",
        title: "Change one field. Get another country.",
        lede: "Few scraper catalogs cover South Asia. Ours reads every Daraz market, and prices come back in local currency. Tap a country to see it switch.",
        product_name: "Redmi Buds 6 Active Wireless Earbuds",
        product_path: "/products/redmi-buds-6-active",
        badge: "-26%",
        keyword: "earbuds",
        markets: [
          { cc: "BD", domain: "www.daraz.com.bd", currency: "BDT", symbol: "৳ ", price: 1849, old: 2499 },
          { cc: "PK", domain: "www.daraz.pk", currency: "PKR", symbol: "Rs ", price: 4290, old: 5799 },
          { cc: "LK", domain: "www.daraz.lk", currency: "LKR", symbol: "Rs ", price: 4560, old: 6160 },
          { cc: "NP", domain: "www.daraz.com.np", currency: "NPR", symbol: "Rs ", price: 2060, old: 2780 },
          { cc: "MM", domain: "www.shop.com.mm", currency: "MMK", symbol: "K ", price: 31900, old: 43100 },
        ],
      }, { anchor: "markets", tip: { text: "Tap a country. Same input, local currency." } }),
      sec("home-pricing", "pricing_calc", {
        eyebrow: "Pay per result",
        title: "You only pay for rows you get",
        lede: "No subscription from us. Drag the slider to see what a run costs.",
        range_label: "How many results?",
        cost_label: "Estimated cost",
        billed_by: "Apify",
      }, { anchor: "pricing", tip: { text: "Drag the slider. You only pay for the rows you get." } }),
      sec("home-custom", "pipeline", {
        eyebrow: "Custom data feeds",
        title: "Any site in. Clean data out. We keep it running.",
        lede: "Tell us the site and the fields you need. We build the scraper, deliver the data on your schedule and fix it when the site changes.",
        ...pipelineNodes,
        chips: ["100 sample rows first", "Pilot in 2 to 3 working days", "You own the data", "We fix it when the site changes"],
        buttons: [{ label: "Get a free pilot", href: "/custom#quote", style: "mark" }, { label: "How custom feeds work", href: "/custom", style: "plain" }],
      }, { anchor: "custom", tip: { text: "Need a site we don't cover? We build it, run it and fix it.", label: "Get a free pilot", href: "/custom#quote" } }),
      sec("home-guides", "guides_teaser", {
        eyebrow: "Guides",
        title: "Learn the exact settings before you run",
        lede: "Step-by-step tutorials for each scraper, with example inputs and what they cost.",
        count: 3,
        button: { label: "All guides", href: "/guides", style: "plain" },
      }, { anchor: "guides", tip: { text: "Prefer to do it yourself? These guides have the exact settings.", label: "Open all guides", href: "/guides" } }),
      sec("home-faq", "faq_chat", {
        eyebrow: "Ask Lex",
        title: "Questions people ask before their first run",
        lede: "Tap a question and I'll answer it.",
        greeting: "Hi. I'm Lex. Ask me anything about Scraplex.",
        items: [
          { q: "How do I run a scraper?", a: "Open the scraper on Apify, create a free Apify account, fill in the input and press Start. Results export to CSV, JSON, Excel or Google Sheets, or come back through the Apify API." },
          { q: "How is pricing worked out?", a: "You pay per result on Apify, at the price shown on each scraper. Apify bills you directly. Custom feeds are quoted per project." },
          { q: "Is scraping this data legal?", a: "Our scrapers collect publicly available data. You are responsible for how you use it, including privacy rules such as GDPR when results contain personal information." },
          { q: "What if a site changes and a scraper breaks?", a: "We monitor runs and fix scrapers when target sites change. For custom feeds, maintenance is part of the plan." },
          { q: "Which Daraz countries are covered?", a: "Pakistan (daraz.pk), Bangladesh (daraz.com.bd), Nepal (daraz.com.np), Sri Lanka (daraz.lk) and Myanmar (shop.com.mm). Prices come back in the local currency." },
          { q: "Do I need a YouTube API key?", a: "No. Paste the video links and run it. Shorts and youtu.be links work too." },
          { q: "Who owns the data and the code?", a: "You own the data we deliver. Scraper code can be handed over on request as part of the quote." },
        ],
      }, { anchor: "faq", tip: { text: "Tap a question and I'll answer it." } }),
      sec("home-band", "cta_band", {
        title: "Ready when you are.",
        text: "Run a ready-made scraper on Apify in a few minutes, or send us a site and get 100 sample rows from a free pilot.",
        buttons: [{ label: "Open on Apify", href: "https://apify.com/itclan-bd", style: "mark", newTab: true }, { label: "Get a custom feed", href: "/custom", style: "plain" }],
      }),
    ],
  }),

  page({
    path: "/scrapers", title: "Scrapers", sort: 2,
    seo_title: "Scrapers | Scraplex",
    seo_description: "Ready-made scrapers for Daraz, YouTube, Google Maps and ad libraries. Each runs on Apify and charges per result.",
    tip: { text: "Missing a site? We build custom scrapers too.", label: "Request a scraper", href: "/custom#quote" },
    sections: [
      sec("scr-browser", "scraper_browser", {
        say: "Pick a scraper and I'll show you a full run, start to finish.",
        title: "Ready-made *scrapers*",
        lede: "Each one runs on Apify and charges per result. Open a scraper to watch a live demo, see every field it returns and copy the input.",
        search_placeholder: "Search by site or data, for example reviews",
        categories: [{ key: "all", label: "All" }, { key: "ecom", label: "E-commerce" }, { key: "social", label: "Social and video" }, { key: "local", label: "Local and maps" }],
        request_title: "Need a site that isn't here?",
        empty_title: "No scraper for that yet. We can build it.",
        request_text: "Tell us the site and the fields. We'll quote a custom scraper.",
        request_button: { label: "Request a scraper", href: "/custom#quote", style: "mark" },
      }),
      sec("scr-band", "cta_band", { use_default: true }),
    ],
  }),

  page({
    path: "/custom", title: "Custom data feeds", sort: 3,
    seo_title: "Custom data feeds | Scraplex",
    seo_description: "Custom web scrapers built, run and maintained for you. Get 100 sample rows from a free pilot before you pay for a build.",
    tip: { text: "Fill in the form and I'll pass it to the team. You get 100 sample rows first.", label: "Go to the form", href: "#quote" },
    sections: [
      sec("cus-hero", "page_hero", {
        say: "Tell me the site. We build the scraper, run it, and keep it running.",
        title: "Custom data feeds, *built and run* for you",
        ledes: ["Tell us the site and the fields. We build the scraper, deliver the data on your schedule and fix it when the site changes. You see 100 sample rows before you pay for the build."],
        buttons: [{ label: "Get a free pilot", href: "#quote", style: "mark" }, { label: "How a project runs", href: "#process", style: "plain" }],
        stats: ["*100* sample rows first", "pilot in *2 to 3* working days", "you own *the data*"],
      }),
      sec("cus-pipe", "pipeline", { eyebrow: "What we do", title: "Any site in. Clean data out. We keep it running.", lede: "", ...pipelineNodes, chips: [], buttons: [] }),
      sec("cus-steps", "steps", {
        eyebrow: "How a project runs",
        title: "From a brief to a feed that keeps working",
        lede: "",
        items: [
          { title: "Brief", text: "Send the site, fields, volume and how often you need it." },
          { title: "Free pilot", text: "We return 100 sample rows so you can check the data." },
          { title: "Fixed quote", text: "One price for the build, one for running it monthly." },
          { title: "Delivery", text: "Data arrives on schedule in the format you chose." },
          { title: "Maintenance", text: "When the site changes, we fix the scraper." },
        ],
      }, { anchor: "process" }),
      sec("cus-deliver", "deliver", {
        eyebrow: "Where your data lands",
        title: "Pick what fits your team",
        lede: "Most clients start with Google Sheets and move to a database or API later.",
        items: [
          { icon: "GS", title: "Google Sheets", text: "Refreshed on schedule" },
          { icon: "XL", title: "CSV or Excel", text: "By email or cloud folder" },
          { icon: "DB", title: "Your database", text: "MySQL, Postgres, BigQuery" },
          { icon: "{}", title: "REST API", text: "Query on demand" },
          { icon: "WH", title: "Webhooks", text: "Push on every update" },
          { icon: "AI", title: "MCP server", text: "For your AI agents" },
        ],
        chips_label: "Typical projects",
        chips: ["Competitor price feeds", "Marketplace seller data", "Local business lists", "Review monitoring", "Real estate listings", "Travel prices", "Auto listings"],
      }),
      sec("cus-quote", "quote_form", {
        eyebrow: "Free pilot",
        title: "Get a free pilot",
        lede: "Tell us the site and the fields. We send 100 sample rows so you can check the data before you pay for a build.",
        bullets: ["Most pilots are ready in two to three working days", "One fixed price for the build, one for running it monthly", "You own the data we deliver"],
        bot_text: "Which site do you need data from, and what should each row contain? I'll pass it to the team.",
        frequencies: ["One-time", "Daily", "Weekly", "Monthly"],
        budgets: ["Not sure yet", "$500 to $2,000", "$2,000 to $5,000", "$5,000 or more", "Monthly feed"],
        submit_label: "Request my free pilot",
        success_text: "Thanks, {name}. The team replies within one working day with a plan for your 100 sample rows.",
        note: "",
      }, { anchor: "quote" }),
      sec("cus-faq", "faq", {
        eyebrow: "Questions",
        title: "Questions about custom projects",
        items: [
          { q: "How fast is the pilot?", a: "Most pilots are ready in two to three working days." },
          { q: "Who owns the data and the code?", a: "You own the data we deliver. Scraper code can be handed over on request as part of the quote." },
          { q: "Can you scrape sites behind a login?", a: "Sometimes, when you have the right to access the data. We review each case during the brief." },
          { q: "What happens when a site changes?", a: "Our monitoring flags failed runs and we fix the scraper. Maintenance is part of every monthly plan." },
        ],
        aside_text: "Didn't find your answer? Put the question in the form and the team will answer it with your pilot plan.",
        aside_button: { label: "Go to the form", href: "#quote", style: "mark" },
        aside2_label: "Prefer to run it yourself?",
        aside2_text: "Our ready-made scrapers start at $0.39 per 1,000 rows on Apify.",
        aside2_button: { label: "Browse scrapers", href: "/scrapers", style: "plain" },
      }, { anchor: "faq" }),
      sec("cus-band", "cta_band", {
        title: "Prefer to run it yourself?",
        text: "Our ready-made scrapers run on Apify in minutes, and the guides show the exact settings.",
        buttons: [{ label: "Browse scrapers", href: "/#scrapers", style: "mark" }, { label: "Read the guides", href: "/guides", style: "plain" }],
      }),
    ],
  }),

  page({
    path: "/guides", title: "Guides", sort: 4,
    seo_title: "Web Scraping Guides | Scraplex",
    seo_description: "Step-by-step guides to scraping Daraz, Google Maps and YouTube data, with example inputs and costs.",
    tip: { text: "Want the data without doing it yourself? We can run it for you.", label: "Get a custom feed", href: "/custom" },
    sections: [
      sec("gd-browser", "guide_browser", {
        say: "Pick a guide. Each one has the exact settings I use and what the run costs.",
        title: "Web scraping *guides*",
        lede: "Practical how-tos for collecting web data: what each site offers, the exact settings to use, and what it costs.",
        groups: [{ key: "all", label: "All guides" }, { key: "daraz", label: "Daraz" }, { key: "youtube", label: "YouTube" }, { key: "maps", label: "Google Maps" }],
        feature_label: "Latest guide",
        feature_button: "Read the guide",
        answer_label: "Short answer.",
        read_label: "Read →",
        empty_text: 'No guides for this site yet. <a href="/custom">Tell us what you need</a> and we\'ll write one.',
      }),
      sec("gd-band", "cta_band", { use_default: true }),
    ],
  }),

  page({
    path: "/about", title: "About", sort: 5,
    seo_title: "About | Scraplex",
    seo_description: "Scraplex is the scraper catalog of ITclan BD: ready-made scrapers on Apify and custom data feeds, built by a team working with clients since 2016.",
    tip: { text: "Want to work with us? Start with a free pilot of 100 rows.", label: "Get a free pilot", href: "/custom" },
    sections: [
      sec("ab-hero", "page_hero", {
        say: "Hi, I'm Lex. Here's the team that built me.",
        title: "About *Scraplex*",
        ledes: [
          "Scraplex is the scraper catalog of ITclan BD, a software development company working with clients since 2016.",
          "We publish ready-made scrapers on the Apify Store for anyone to run, and we build custom data feeds for teams that need more. The same people who build the public scrapers build and maintain your custom ones.",
        ],
        buttons: [{ label: "See our Apify profile", href: "https://apify.com/itclan-bd", style: "ink", newTab: true }, { label: "Visit ITclan BD", href: "https://itclanbd.com", style: "plain", newTab: true }],
        stats: [],
        ledger_caption: "scraplex / company.json",
        ledger: [
          { label: "Company", value: "ITclan BD", mono: false },
          { label: "Working since", value: "2016", mono: false },
          { label: "Apify handle", value: "itclan-bd", mono: true },
          { label: "Public scrapers", value: "{count}", mono: false },
          { label: "Runs on Apify", value: "3,300+", mono: false },
          { label: "Countries served", value: "72+", mono: false },
        ],
      }),
      sec("ab-stats", "stats", {
        eyebrow: "ITclan BD in numbers",
        title: "Years of building for clients worldwide",
        lede: "Scraplex sits on top of a decade of client work. These are ITclan BD's own figures.",
        items: [
          { value: 1535, suffix: "+", label: "projects completed" },
          { value: 850, suffix: "+", label: "happy clients" },
          { value: 72, suffix: "+", label: "countries served" },
          { value: 650, suffix: "+", label: "client feedbacks" },
        ],
      }),
      sec("ab-skills", "skills", {
        eyebrow: "Our skills",
        title: "The skills behind every scraper",
        lede: "Scraping well takes more than code that reads a page. It takes people who build websites, software and reports for a living.",
        items: [
          { name: "Web design and development", value: 95, text: "We build websites every day, so we know how they are put together and how to read them cleanly." },
          { name: "Management software", value: 95, text: "Dashboards and back-office systems that your scraped data can flow straight into." },
          { name: "Web optimization", value: 90, text: "Fast, efficient code. For scrapers that means fewer requests and a lower cost per run." },
          { name: "Mobile apps, Android and iOS", value: 90, text: "Apps that put the data in front of your team, wherever they are." },
          { name: "Digital marketing", value: 85, text: "We know what marketers need from price, review and lead data, and which fields matter." },
          { name: "Graphic, UX and UI design", value: 85, text: "Clear reports and interfaces, so the data is easy to read and act on." },
        ],
      }),
      sec("ab-values", "values", {
        eyebrow: "What we value",
        title: "How we work with you",
        lede: "",
        items: [
          { num: "01", title: "Innovation", tag: "Cutting-edge tech solutions.", text: "New sites and new data sources, handled with current tools." },
          { num: "02", title: "Quality", tag: "Reliable, scalable results.", text: "Every scraper is monitored and fixed when a site changes." },
          { num: "03", title: "Collaboration", tag: "Strong teamwork.", text: "You get one team from the brief to the monthly feed." },
          { num: "04", title: "Customer satisfaction", tag: "Your success first.", text: "You see 100 sample rows before you pay for a build." },
        ],
      }),
      sec("ab-paths", "two_paths", {
        eyebrow: "Two ways to work with us",
        title: "Run it yourself, or have it run for you",
        lede: "",
        boxes: [
          { title: "Ready-made scrapers", price: "from $0.39", price_note: "per 1,000 rows, billed by Apify", bullets: ["Start in minutes with a free Apify account", "Export to CSV, JSON, Excel or Google Sheets", "Schedules, webhooks and API access"], button: { label: "Browse scrapers", href: "/#scrapers", style: "ink" }, highlight: false },
          { title: "Custom data feeds", price: "Fixed quote", price_note: "after a free pilot", bullets: ["Any site, the exact fields you need", "100 sample rows before you commit", "We fix it when the site changes"], button: { label: "Get a custom feed", href: "/custom", style: "mark" }, highlight: true },
        ],
      }),
      sec("ab-band", "cta_band", {
        title: "Let's build your data feed.",
        text: "Tell us the site and the fields. We'll send 100 sample rows from a free pilot.",
        buttons: [{ label: "Get a custom feed", href: "/custom", style: "mark" }, { label: "Browse scrapers", href: "/#scrapers", style: "plain" }],
      }),
    ],
  }),

  page({
    path: "/404", title: "Page not found", sort: 99, noindex: true,
    seo_title: "Page not found | Scraplex",
    seo_description: "This page could not be found.",
    sections: [
      sec("nf-hero", "page_hero", {
        say: "I looked everywhere. This page isn't here.",
        title: "Page not *found*",
        ledes: ["The link may be old, or the address has a typo. These will get you back on track."],
        buttons: [{ label: "Go to the home page", href: "/", style: "mark" }, { label: "Browse scrapers", href: "/scrapers", style: "plain" }, { label: "Read the guides", href: "/guides", style: "plain" }],
        stats: [],
        flat: true,
      }),
    ],
  }),
];
