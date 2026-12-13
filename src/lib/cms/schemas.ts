/* Field definitions for every editable thing. The admin builds its forms from these,
   so adding a field here is enough to make it editable. */

export type Field =
  | { name: string; label: string; type: "text" | "textarea" | "html" | "url" | "image" | "number" | "boolean" | "code" | "date"; help?: string; placeholder?: string; rows?: number; wide?: boolean; /** html only: one line of inline text, no paragraphs or headings */ inline?: boolean }
  | { name: string; label: string; type: "select"; options: { value: string; label: string }[]; help?: string; wide?: boolean }
  | { name: string; label: string; type: "link"; help?: string; wide?: boolean }
  | { name: string; label: string; type: "strings"; help?: string; placeholder?: string; wide?: boolean }
  | { name: string; label: string; type: "list"; fields: Field[]; itemLabel?: string; help?: string; wide?: boolean }
  | { name: string; label: string; type: "object"; fields: Field[]; help?: string; wide?: boolean }
  | { name: string; label: string; type: "table"; help?: string; wide?: boolean }
  | { name: string; label: string; type: "scraper"; help?: string; wide?: boolean }
  | { name: string; label: string; type: "scrapers"; help?: string; wide?: boolean };

const HL = "Wrap words in *asterisks* to highlight them.";
const BOLD = "Wrap words in *asterisks* to make them bold.";

const head: Field[] = [
  { name: "eyebrow", label: "Eyebrow", type: "text", help: "Small label above the heading." },
  { name: "title", label: "Heading", type: "text", wide: true },
  { name: "lede", label: "Intro text", type: "textarea", wide: true },
];
const link = (name: string, label: string): Field => ({ name, label, type: "link" });
const buttons: Field = { name: "buttons", label: "Buttons", type: "list", itemLabel: "label", fields: [
  { name: "label", label: "Label", type: "text" },
  { name: "href", label: "Link", type: "url" },
  { name: "style", label: "Style", type: "select", options: [{ value: "mark", label: "Yellow" }, { value: "ink", label: "Dark" }, { value: "plain", label: "Outline" }] },
  { name: "newTab", label: "Open in a new tab", type: "boolean" },
] };
const qa: Field = { name: "items", label: "Questions", type: "list", itemLabel: "q", fields: [
  { name: "q", label: "Question", type: "text", wide: true },
  { name: "a", label: "Answer", type: "textarea", wide: true },
] };
const nodes = (name: string, label: string): Field => ({ name, label, type: "list", itemLabel: "label", fields: [
  { name: "icon", label: "Icon text", type: "text", help: "Two characters, e.g. GS" },
  { name: "label", label: "Label", type: "text" },
] });

export interface SectionType {
  label: string;
  description: string;
  fields: Field[];
  /** Sections that only make sense once per page, or need special data. */
  special?: boolean;
}

export const SECTION_TYPES: Record<string, SectionType> = {
  page_hero: {
    label: "Page hero",
    description: "Lex with a speech bubble, big heading, intro, buttons and stats. Optional side panel of facts.",
    fields: [
      { name: "say", label: "Lex says", type: "text", wide: true },
      { name: "title", label: "Heading", type: "text", help: HL, wide: true },
      { name: "ledes", label: "Intro paragraphs", type: "strings", wide: true },
      buttons,
      { name: "stats", label: "Stats line", type: "strings", help: BOLD },
      { name: "ledger_caption", label: "Side panel caption", type: "text", help: "Leave the panel rows empty for no side panel." },
      { name: "ledger", label: "Side panel rows", type: "list", itemLabel: "label", fields: [
        { name: "label", label: "Label", type: "text" },
        { name: "value", label: "Value", type: "text" },
        { name: "mono", label: "Monospace", type: "boolean" },
      ] },
      { name: "flat", label: "No bottom border", type: "boolean" },
    ],
  },
  home_hero: {
    label: "Home hero (animated)",
    description: "The home page hero with Lex reading products into a spreadsheet.",
    special: true,
    fields: [
      { name: "say", label: "Lex says", type: "text", wide: true },
      { name: "title", label: "Heading", type: "text", help: HL, wide: true },
      { name: "lede", label: "Intro text", type: "textarea", wide: true },
      buttons,
      { name: "stats", label: "Stats line", type: "strings", help: BOLD },
      { name: "scene_url", label: "Browser address", type: "text", help: "The keyword is appended in bold." },
      { name: "scene_keyword", label: "Keyword", type: "text" },
      { name: "scene_file", label: "Spreadsheet caption", type: "text" },
      { name: "currency", label: "Currency symbol", type: "text" },
      { name: "columns", label: "Spreadsheet columns", type: "strings", help: "Six columns: title, price, discount, seller, rating, sold." },
      { name: "products", label: "Products", type: "list", itemLabel: "title", fields: [
        { name: "title", label: "Title", type: "text" },
        { name: "price", label: "Price", type: "number" },
        { name: "discount", label: "Discount %", type: "number" },
        { name: "seller", label: "Seller", type: "text" },
        { name: "rating", label: "Rating", type: "text" },
        { name: "sold", label: "Sold", type: "text" },
      ] },
      { name: "lines", label: "What Lex says during the animation", type: "strings", help: "Start, middle, done." },
      { name: "exports", label: "Export buttons", type: "strings" },
    ],
  },
  demo_studio: {
    label: "Live demo studio",
    description: "Scraper picker and the animated demo console. Demo data comes from each scraper.",
    special: true,
    fields: [...head, { name: "note", label: "Note under the picker", type: "text", wide: true }],
  },
  scraper_catalog: {
    label: "Scraper cards",
    description: "A card for every published scraper, three to a row, with a request box underneath. {count} in the text becomes the number of scrapers.",
    fields: [
      ...head,
      { name: "see_label", label: "Card button", type: "text" },
      { name: "apify_label", label: "Card Apify button", type: "text" },
      { name: "request_title", label: "Request box heading", type: "text" },
      { name: "request_text", label: "Request box text", type: "text", wide: true },
      link("request_button", "Request box button"),
    ],
  },
  scraper_browser: {
    label: "Scraper list with search",
    description: "Hero with search and category filters, then every published scraper.",
    special: true,
    fields: [
      { name: "say", label: "Lex says", type: "text", wide: true },
      { name: "title", label: "Heading", type: "text", help: HL, wide: true },
      { name: "lede", label: "Intro text", type: "textarea", wide: true },
      { name: "search_placeholder", label: "Search placeholder", type: "text", wide: true },
      { name: "categories", label: "Category filters", type: "list", itemLabel: "label", help: "Key must match a scraper's category key. Use 'all' for the reset button.", fields: [
        { name: "key", label: "Key", type: "text" },
        { name: "label", label: "Label", type: "text" },
      ] },
      { name: "request_title", label: "Request box heading", type: "text" },
      { name: "empty_title", label: "Heading when nothing matches", type: "text" },
      { name: "request_text", label: "Request box text", type: "text", wide: true },
      link("request_button", "Request box button"),
    ],
  },
  guide_browser: {
    label: "Guide list with filters",
    description: "Hero with site filters, the latest guide featured, then all guides.",
    special: true,
    fields: [
      { name: "say", label: "Lex says", type: "text", wide: true },
      { name: "title", label: "Heading", type: "text", help: HL, wide: true },
      { name: "lede", label: "Intro text", type: "textarea", wide: true },
      { name: "groups", label: "Site filters", type: "list", itemLabel: "label", help: "Key must match a scraper's guide group. Use 'all' for the reset button.", fields: [
        { name: "key", label: "Key", type: "text" },
        { name: "label", label: "Label", type: "text" },
      ] },
      { name: "feature_label", label: "Featured label", type: "text" },
      { name: "feature_button", label: "Featured button", type: "text" },
      { name: "answer_label", label: "Short answer label", type: "text" },
      { name: "read_label", label: "Row link text", type: "text" },
      { name: "empty_text", label: "Text when no guides match", type: "html", inline: true, wide: true },
    ],
  },
  markets: {
    label: "Daraz markets switcher",
    description: "Country buttons that switch the example product's price and currency.",
    fields: [
      ...head,
      { name: "product_name", label: "Product name", type: "text" },
      { name: "product_path", label: "Product path", type: "text" },
      { name: "badge", label: "Discount badge", type: "text" },
      { name: "keyword", label: "Keyword in the code sample", type: "text" },
      { name: "markets", label: "Markets", type: "list", itemLabel: "cc", fields: [
        { name: "cc", label: "Country code", type: "text" },
        { name: "domain", label: "Domain", type: "text" },
        { name: "currency", label: "Currency", type: "text" },
        { name: "symbol", label: "Symbol (with space)", type: "text" },
        { name: "price", label: "Price", type: "number" },
        { name: "old", label: "Old price", type: "number" },
      ] },
    ],
  },
  pricing_calc: {
    label: "Pricing calculator",
    description: "Slider that estimates run cost. Prices and tips come from each scraper.",
    fields: [
      ...head,
      { name: "range_label", label: "Slider label", type: "text" },
      { name: "cost_label", label: "Cost label", type: "text" },
      { name: "billed_by", label: "Billed by", type: "text" },
    ],
  },
  pipeline: {
    label: "Data pipeline",
    description: "Animated sources → Scraplex → destinations diagram, with optional chips and buttons.",
    fields: [
      ...head,
      { name: "in_label", label: "Sources label", type: "text" },
      nodes("inputs", "Sources"),
      { name: "engine_title", label: "Middle title", type: "text" },
      { name: "engine_sub", label: "Middle subtitle", type: "text" },
      { name: "out_label", label: "Destinations label", type: "text" },
      nodes("outputs", "Destinations"),
      { name: "chips", label: "Chips under the diagram", type: "strings" },
      buttons,
    ],
  },
  guides_teaser: {
    label: "Latest guides",
    description: "Cards for the newest guides.",
    fields: [...head, { name: "count", label: "How many guides", type: "number" }, link("button", "Button")],
  },
  faq_chat: {
    label: "Ask Lex (chat FAQ)",
    description: "Question buttons; Lex types the answer in a chat thread.",
    fields: [...head, { name: "greeting", label: "Lex's greeting", type: "text", wide: true }, qa],
  },
  faq: {
    label: "FAQ list",
    description: "Expandable questions with an optional side panel.",
    fields: [
      { name: "eyebrow", label: "Eyebrow", type: "text" },
      { name: "title", label: "Heading", type: "text", wide: true },
      qa,
      { name: "aside_text", label: "Side box: Lex says", type: "textarea", help: "Leave empty for no side panel.", wide: true },
      link("aside_button", "Side box button"),
      { name: "aside2_label", label: "Second box label", type: "text" },
      { name: "aside2_text", label: "Second box text", type: "text" },
      link("aside2_button", "Second box button"),
    ],
  },
  steps: {
    label: "Numbered steps",
    description: "A row of numbered process steps.",
    fields: [...head, { name: "items", label: "Steps", type: "list", itemLabel: "title", fields: [
      { name: "title", label: "Title", type: "text" },
      { name: "text", label: "Text", type: "textarea" },
    ] }],
  },
  deliver: {
    label: "Delivery options",
    description: "Icon tiles with a title and a line of text, plus chips.",
    fields: [
      ...head,
      { name: "items", label: "Tiles", type: "list", itemLabel: "title", fields: [
        { name: "icon", label: "Icon text", type: "text" },
        { name: "title", label: "Title", type: "text" },
        { name: "text", label: "Text", type: "text" },
      ] },
      { name: "chips_label", label: "Chips label", type: "text" },
      { name: "chips", label: "Chips", type: "strings" },
    ],
  },
  quote_form: {
    label: "Free-pilot form",
    description: "Lead form. Submissions appear under Leads in the CMS.",
    fields: [
      { name: "eyebrow", label: "Eyebrow", type: "text" },
      { name: "title", label: "Heading", type: "text" },
      { name: "lede", label: "Intro text", type: "textarea", wide: true },
      { name: "bullets", label: "Checklist", type: "strings", wide: true },
      { name: "bot_text", label: "Lex's prompt", type: "textarea", wide: true },
      { name: "frequencies", label: "How-often options", type: "strings" },
      { name: "budgets", label: "Budget options", type: "strings" },
      { name: "submit_label", label: "Submit button", type: "text" },
      { name: "success_text", label: "Reply after sending", type: "textarea", help: "{name} is replaced by the sender's first name.", wide: true },
      { name: "note", label: "Small print under the button", type: "text", wide: true },
    ],
  },
  stats: {
    label: "Counting stats",
    description: "Big numbers that count up when scrolled into view.",
    fields: [...head, { name: "items", label: "Stats", type: "list", itemLabel: "label", fields: [
      { name: "value", label: "Number", type: "number" },
      { name: "suffix", label: "Suffix", type: "text" },
      { name: "label", label: "Label", type: "text" },
    ] }],
  },
  skills: {
    label: "Skill bars",
    description: "Labelled percentage bars.",
    fields: [...head, { name: "items", label: "Skills", type: "list", itemLabel: "name", fields: [
      { name: "name", label: "Skill", type: "text" },
      { name: "value", label: "Percent", type: "number" },
      { name: "text", label: "Text", type: "textarea" },
    ] }],
  },
  values: {
    label: "Values",
    description: "Numbered value cards.",
    fields: [...head, { name: "items", label: "Values", type: "list", itemLabel: "title", fields: [
      { name: "num", label: "Number", type: "text" },
      { name: "title", label: "Title", type: "text" },
      { name: "tag", label: "Tagline", type: "text" },
      { name: "text", label: "Text", type: "textarea" },
    ] }],
  },
  two_paths: {
    label: "Two boxes (offers)",
    description: "Side-by-side offer boxes with price, bullets and a button.",
    fields: [...head, { name: "boxes", label: "Boxes", type: "list", itemLabel: "title", fields: [
      { name: "title", label: "Title", type: "text" },
      { name: "price", label: "Price", type: "text" },
      { name: "price_note", label: "Price note", type: "text" },
      { name: "bullets", label: "Bullets", type: "strings" },
      link("button", "Button"),
      { name: "highlight", label: "Highlight this box", type: "boolean" },
    ] }],
  },
  rich_text: {
    label: "Rich text",
    description: "Free-form content: paragraphs, headings, lists, tables, images.",
    fields: [...head, { name: "html", label: "Content", type: "html", rows: 16, wide: true }],
  },
  image_text: {
    label: "Image and text",
    description: "An image beside a heading, text and buttons.",
    fields: [
      ...head,
      { name: "image", label: "Image", type: "image" },
      { name: "image_alt", label: "Image description (alt text)", type: "text" },
      { name: "html", label: "Text", type: "html", wide: true },
      buttons,
      { name: "reverse", label: "Image on the left", type: "boolean" },
    ],
  },
  cta_band: {
    label: "Call-to-action band",
    description: "Dark band with Lex, a heading, text and buttons.",
    fields: [
      { name: "use_default", label: "Use the site-wide band from Settings", type: "boolean" },
      { name: "title", label: "Heading", type: "text", wide: true },
      { name: "text", label: "Text", type: "textarea", wide: true },
      buttons,
    ],
  },
};

/* ---------- Collections ---------- */
export const scraperFields: Field[] = [
  { name: "name", label: "Name", type: "text" },
  { name: "slug", label: "URL slug", type: "text", help: "The page lives at /scrapers/<slug>. Also used as the Apify actor name." },
  { name: "short_name", label: "Short name", type: "text", help: "Used in footers, pickers and headings." },
  { name: "no", label: "Number on the tile", type: "text" },
  { name: "short", label: "One-line summary", type: "textarea", wide: true },
  { name: "intro", label: "Intro paragraph", type: "textarea", wide: true },
  { name: "run_on_platform", label: "Run on Scraplex (Try now)", type: "boolean", help: "On: visitors run it here and pay with credits. Off: it runs on Apify." },
  { name: "price", label: "Price shown", type: "number", help: "Apify: US dollars per 1,000. Run on Scraplex: credits per unit. What's actually charged is set under Billing → Prices." },
  { name: "unit", label: "Unit", type: "text", help: "results, reviews…" },
  { name: "cat", label: "Category key", type: "text", help: "ecom, social or local (sets the colour)." },
  { name: "cat_name", label: "Category name", type: "text" },
  { name: "icon_url", label: "Icon", type: "image" },
  { name: "apify_url", label: "Apify link", type: "url", help: "Leave empty to use the Apify base URL from Settings plus the slug." },
  { name: "guide_group", label: "Guide group", type: "text", help: "Key used by the guide filters, e.g. daraz." },
  { name: "facts", label: "Fact strip", type: "list", itemLabel: "label", fields: [
    { name: "label", label: "Label", type: "text" }, { name: "value", label: "Value", type: "text" },
  ] },
  { name: "field_groups", label: "Output fields", type: "list", itemLabel: "group", fields: [
    { name: "group", label: "Group", type: "text" }, { name: "fields", label: "Fields (comma separated)", type: "textarea" },
  ] },
  { name: "inputs", label: "Input options", type: "list", itemLabel: "option", fields: [
    { name: "option", label: "Option", type: "text" }, { name: "description", label: "What it does", type: "text" },
  ] },
  { name: "run_input", label: "Python run_input", type: "code", help: "The dictionary shown in the code sample." },
  { name: "uses", label: "Use cases", type: "list", itemLabel: "title", fields: [
    { name: "title", label: "Title", type: "text" }, { name: "text", label: "Text", type: "textarea" },
  ] },
  { name: "faq", label: "FAQ", type: "list", itemLabel: "q", fields: [
    { name: "q", label: "Question", type: "text", wide: true }, { name: "a", label: "Answer", type: "textarea", wide: true },
  ] },
  { name: "related", label: "Related scrapers", type: "scrapers" },
  { name: "card_fields", label: "Home card: field chips", type: "strings" },
  { name: "card_uses", label: "Home card: use cases", type: "list", itemLabel: "title", fields: [
    { name: "title", label: "Title", type: "text" }, { name: "text", label: "Text", type: "text" },
  ] },
  { name: "calc_label", label: "Pricing calculator: button label", type: "text" },
  { name: "compare_label", label: "Pricing calculator: comparison label", type: "text" },
  { name: "calc_tip", label: "Pricing calculator: tip", type: "textarea", wide: true },
  { name: "demo", label: "Live demo data", type: "object", wide: true, fields: [
    { name: "input", label: "Input fields typed in", type: "list", itemLabel: "key", fields: [
      { name: "key", label: "Key", type: "text" }, { name: "value", label: "Value", type: "text" },
    ] },
    { name: "log", label: "Run log", type: "list", itemLabel: "line", fields: [
      { name: "line", label: "Line", type: "text" }, { name: "count", label: "Results so far", type: "number" },
    ] },
    { name: "cols", label: "Result columns", type: "strings" },
    { name: "sel", label: "Highlighted column (0 = first)", type: "number" },
    { name: "wrap", label: "Wrapping column (-1 = none)", type: "number" },
    { name: "rows", label: "Result rows", type: "table" },
    { name: "result", label: "Result summary", type: "text", wide: true },
  ] },
  { name: "seo_title", label: "SEO title", type: "text", help: "Defaults to '<name> | <site name>'.", wide: true },
  { name: "seo_description", label: "SEO description", type: "textarea", help: "Defaults to the summary and price.", wide: true },
];

export const guideFields: Field[] = [
  { name: "title", label: "Title", type: "text", wide: true },
  { name: "slug", label: "URL slug", type: "text", help: "The guide lives at /guides/<slug>." },
  { name: "scraper_slug", label: "Scraper", type: "scraper" },
  { name: "date", label: "Date", type: "date" },
  { name: "read_time", label: "Reading time", type: "text", placeholder: "6 min" },
  { name: "description", label: "Summary", type: "textarea", wide: true },
  { name: "answer", label: "Short answer", type: "textarea", wide: true },
  { name: "cover_image", label: "Social image", type: "image", help: "Used when the guide is shared. Optional." },
  { name: "body", label: "Body", type: "html", rows: 28, wide: true, help: "Each <h2> heading is listed under 'On this page' automatically. Related guides (same scraper or guide group) are added at the end, so don't list them here. Links like #daraz-product-scraper point to that scraper's page; #custom points to /custom." },
  { name: "cta", label: "Try box: text", type: "textarea", help: "Defaults to the price line from Settings. {price}, {unit} and {name} are filled in.", wide: true },
  { name: "cta_box", label: "Try box", type: "object", wide: true, help: "The yellow box after the article. Leave fields empty to use the defaults from Settings → Templates → Guide.", fields: [
    { name: "hide", label: "Hide this box", type: "boolean" },
    { name: "title", label: "Heading", type: "text", help: "Defaults to 'Try the {name}'. {name} = scraper name.", wide: true },
    { ...buttons, help: "Leave empty for the default 'Run on Apify' and 'Watch it run' buttons." },
  ] },
  { name: "faq", label: "FAQ", type: "list", itemLabel: "q", fields: [
    { name: "q", label: "Question", type: "text", wide: true }, { name: "a", label: "Answer", type: "textarea", wide: true },
  ] },
  { name: "seo_title", label: "SEO title", type: "text", help: "Defaults to '<title> | <site name>'.", wide: true },
  { name: "seo_description", label: "SEO description", type: "textarea", help: "Defaults to the summary.", wide: true },
];

export const pageMetaFields: Field[] = [
  { name: "title", label: "Page name", type: "text", help: "Shown in the CMS." },
  { name: "path", label: "URL path", type: "text", help: "e.g. /pricing or /legal/privacy. Lowercase letters, numbers and dashes." },
  { name: "seo_title", label: "SEO title", type: "text", wide: true },
  { name: "seo_description", label: "SEO description", type: "textarea", wide: true },
  { name: "og_image", label: "Social image", type: "image" },
  { name: "noindex", label: "Hide from search engines", type: "boolean" },
  { name: "tip", label: "Lex's floating tip", type: "object", help: "Shown after the visitor scrolls. Sections with their own tips override it.", fields: [
    { name: "text", label: "Text", type: "text", wide: true },
    { name: "label", label: "Link label", type: "text" },
    { name: "href", label: "Link", type: "url" },
  ] },
];

const tipFields: Field[] = [
  { name: "text", label: "Text", type: "text", wide: true },
  { name: "label", label: "Link label", type: "text" },
  { name: "href", label: "Link", type: "url" },
];

export const settingsGeneralFields: Field[] = [
  { name: "site_name", label: "Site name", type: "text" },
  { name: "brand_mark", label: "Logo letters", type: "text", help: "The two letters in the logo box." },
  { name: "site_url", label: "Site URL", type: "url", help: "e.g. https://scraplex.com. Used for canonical links and the sitemap." },
  { name: "org_name", label: "Company name", type: "text" },
  { name: "org_url", label: "Company website", type: "url" },
  { name: "apify_base", label: "Apify base URL", type: "url", help: "Scraper slug is appended for 'Run on Apify' links." },
  link("header_cta", "Header button"),
  { name: "footer_tagline", label: "Footer tagline", type: "textarea", wide: true },
  { name: "footer_left", label: "Footer bottom line (left)", type: "html", inline: true, wide: true },
  { name: "footer_right", label: "Footer bottom line (right)", type: "text", wide: true },
  { name: "footer_note", label: "Footer small print", type: "textarea", wide: true },
  { name: "band", label: "Site-wide call-to-action band", type: "object", wide: true, fields: [
    { name: "title", label: "Heading", type: "text", wide: true },
    { name: "text", label: "Text", type: "textarea", wide: true },
    buttons,
  ] },
  { name: "general_faq", label: "General FAQ (added to scraper pages)", type: "list", itemLabel: "q", wide: true, fields: [
    { name: "q", label: "Question", type: "text", wide: true }, { name: "a", label: "Answer", type: "textarea", wide: true },
  ] },
];

export const settingsSeoFields: Field[] = [
  { name: "google_site_verification", label: "Google Search Console verification", type: "text", help: "The token, or the whole <meta> tag Search Console gives you.", wide: true },
  { name: "ga_measurement_id", label: "Google Analytics ID", type: "text", placeholder: "G-XXXXXXXXXX" },
  { name: "default_og_image", label: "Default social image", type: "image" },
];

export const scraperTemplateFields: Field[] = [
  { name: "watch_label", label: "Hero: demo button", type: "text" },
  { name: "apify_label", label: "Hero: Apify button", type: "text" },
  { name: "custom_label", label: "Hero: custom button", type: "text" },
  { name: "custom_href", label: "Hero: custom button link", type: "url" },
  { name: "demo_eyebrow", label: "Demo eyebrow", type: "text" },
  { name: "demo_title", label: "Demo heading", type: "text", help: "{name} = scraper short name." },
  { name: "demo_lede", label: "Demo intro", type: "textarea", wide: true },
  { name: "demo_note", label: "Demo note", type: "text", wide: true },
  { name: "output_eyebrow", label: "Output eyebrow", type: "text" },
  { name: "output_title", label: "Output heading", type: "text" },
  { name: "output_lede", label: "Output intro", type: "textarea", wide: true },
  { name: "input_eyebrow", label: "Input eyebrow", type: "text" },
  { name: "input_title", label: "Input heading", type: "text" },
  { name: "input_col_option", label: "Input table: first column", type: "text" },
  { name: "input_col_desc", label: "Input table: second column", type: "text" },
  { name: "dev_eyebrow", label: "Code eyebrow", type: "text" },
  { name: "dev_title", label: "Code heading", type: "text" },
  { name: "dev_lede", label: "Code intro", type: "textarea", wide: true },
  { name: "uses_eyebrow", label: "Use cases eyebrow", type: "text" },
  { name: "uses_title", label: "Use cases heading", type: "text" },
  { name: "faq_eyebrow", label: "FAQ eyebrow", type: "text" },
  { name: "faq_title", label: "FAQ heading", type: "text" },
  { name: "general_faq_count", label: "General FAQ questions to add", type: "number" },
  { name: "guides_label", label: "Guides label", type: "text" },
  { name: "billed_by", label: "Price note", type: "text" },
  { name: "related_eyebrow", label: "Related eyebrow", type: "text" },
  { name: "related_title", label: "Related heading", type: "text" },
  { name: "card_cta", label: "Card link text", type: "text" },
  { name: "band_title", label: "Band heading", type: "text", wide: true },
  { name: "band_text", label: "Band text", type: "textarea", wide: true },
  { name: "tip", label: "Lex's tip", type: "object", fields: tipFields },
];

export const guideTemplateFields: Field[] = [
  { name: "crumb", label: "Breadcrumb", type: "text" },
  { name: "byline", label: "Byline", type: "text" },
  { name: "updated_label", label: "'Updated' label", type: "text" },
  { name: "answer_label", label: "Short answer label", type: "text" },
  { name: "cta_title", label: "Try box heading", type: "text", help: "{name} = scraper name." },
  { name: "cta_default", label: "Try box default line", type: "text", help: "{price} and {unit} are filled in.", wide: true },
  { name: "cta_run", label: "Try box: Apify button", type: "text" },
  { name: "cta_watch", label: "Try box: demo button", type: "text" },
  { name: "toc_label", label: "Contents label", type: "text" },
  { name: "related_title", label: "Related guides heading", type: "text", help: "Shown above the automatic list of guides for the same scraper or guide group." },
  { name: "box_demo", label: "Sidebar: demo button", type: "text" },
  { name: "box_apify", label: "Sidebar: Apify button", type: "text" },
  { name: "side_title", label: "Sidebar box heading", type: "text" },
  { name: "side_text", label: "Sidebar box text", type: "textarea", wide: true },
  link("side_button", "Sidebar box button"),
  { name: "more_eyebrow", label: "More guides eyebrow", type: "text" },
  { name: "more_title", label: "More guides heading", type: "text" },
  { name: "tip", label: "Lex's tip", type: "object", help: "{name} = scraper name.", fields: tipFields },
];

/* Empty value for a field, used when adding list items or new sections. */
export function emptyValue(f: Field): any {
  switch (f.type) {
    case "number": return 0;
    case "boolean": return false;
    case "strings": case "list": case "table": case "scrapers": return [];
    case "link": return { label: "", href: "", style: "plain" };
    case "object": return emptyObject(f.fields);
    default: return "";
  }
}
export function emptyObject(fields: Field[]): Record<string, any> {
  return Object.fromEntries(fields.map(f => [f.name, emptyValue(f)]));
}
