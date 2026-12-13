# Scraplex

The Scraplex website and its CMS. Next.js 16 (App Router, TypeScript), Supabase (Postgres, Auth, Storage) and RTK Query in the admin.

- **Public site**: every page is server-rendered and cached as static HTML. Saving in the CMS refreshes the cached pages immediately. Edits made directly in Supabase show up within 5 minutes.
- **CMS** at `/admin`: pages built from sections, menus, scrapers, guides, media library, leads from the free-pilot form, site settings and your profile. Sign in at `/login`.

## Run it locally

```bash
npm install
npm run dev            # http://localhost:3000
```

Without Supabase settings the site renders its built-in starting content (`src/lib/seed/`), and `/admin` shows setup steps. Use Node 22 or later; Node 20 works but Supabase prints a deprecation warning.

## Connect Supabase

1. **Create a project** at supabase.com.
2. **Create the tables**: open *SQL Editor* and run the files in `supabase/migrations/` in order: `0001_init.sql`, `0002_mail.sql`, `0003_roles.sql`, `0004_guide_cta_box.sql`, `0005_ad_scrapers.sql`, `0006_tiktok_scraper.sql`, `0007_credits.sql`. They create the tables, the `media` storage bucket, the email settings, and the roles with the row-level security that enforces them. Each is safe to run again.
3. **Auth settings** (*Authentication*):
   - *Sign In / Providers → Email*: turn **on** "Allow new users to sign up" so customers can create accounts, and keep "Confirm email" on. Turn it on only after `0007_credits.sql` has run. Anyone who signs up gets the role `none` and cannot open the CMS.
   - *URL Configuration*: set the Site URL to your domain and add `https://YOUR-DOMAIN/auth/callback**` (the `**` covers the `?next=` part; also add `http://localhost:3000/auth/callback**`) to the redirect URLs. Sign-up, password-reset and email-change links go through it.
4. **Environment**: copy `.env.example` to `.env.local` and fill in the URL, the anon (publishable) key, the secret (service role) key, and the default admin's email, name and password.
5. **Seed**:
   ```bash
   npm run seed
   ```
   This loads the starting pages, scrapers, guides, menus and settings into empty tables, and creates the default admin user (`ADMIN_EMAIL` / `ADMIN_PASSWORD`). Running it again never overwrites CMS edits; `npm run seed -- --force` does. `npm run seed:sql` prints the content as SQL instead, if you'd rather paste it into the SQL editor (it doesn't create the user).
6. Restart `npm run dev`, sign in at `/login`, and **change the default password** under *Profile*.

## Deploy (Vercel)

Import the repo and set these in *Project → Settings → Environment Variables*: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. The secret key has no `NEXT_PUBLIC_` prefix, so it stays on the server and never reaches the browser. The form needs it to read the email settings when an anonymous visitor submits. Without it, leads are still saved but no email is sent. `ADMIN_*` is only needed where you run `npm run seed`. Preview deployments get a `robots.txt` that blocks crawlers.

## Using the CMS

| Area | What you can do |
|---|---|
| **Pages** | Create pages at any path (e.g. `/pricing`, `/legal/privacy`). A page is a list of sections: add, reorder, duplicate, hide or delete them. Set SEO title, description, social image, "hide from search engines" and Lex's floating tip. Drafts are invisible to visitors. |
| **Section types** | Page hero, rich text, image and text, FAQ list, Ask-Lex chat FAQ, numbered steps, stats, skill bars, values, offer boxes, delivery tiles, data pipeline, call-to-action band, free-pilot form, scraper cards, scraper list with search, guide list with filters, latest guides, live demo studio, pricing calculator, Daraz markets switcher, and the animated home hero. Wrap words in `*asterisks*` in headings to highlight them. |
| **Menus** | Header links (with optional dropdowns) and footer columns. A column or dropdown can fill itself from all scrapers or the latest guides. |
| **Scrapers** | Everything on `/scrapers/<slug>`: intro, price, facts, output fields, inputs, code sample, use cases, FAQ, related scrapers, the live-demo data and the pricing-calculator labels. |
| **Guides** | Articles at `/guides/<slug>`: HTML body with a toolbar and preview, table of contents, FAQ, short answer, SEO. |
| **Media** | Upload images, PDFs and MP4 (up to 10 MB) to Supabase Storage; pick them in any image field or insert them into HTML. |
| **Leads** | Submissions from the free-pilot form: status, private notes, whether the email notification went out (and why not), CSV export. |
| **Settings** | Site name, logo letters, header button, footer text, site-wide CTA band, general FAQ, Search Console verification, Google Analytics, default social image, and every heading and label on scraper and guide pages. |
| **Settings → Email** (admins) | SMTP server (with presets for Gmail, Microsoft 365, Zoho, Brevo, Resend, SendGrid, Mailgun and Amazon SES), sender, who gets notified, an optional auto-reply to the sender, and a test button. The SMTP password is write-only and never sent back to the browser. |
| **Users** | Add people with a password and a role, change roles, disable or remove accounts, reset passwords. Needs `SUPABASE_SERVICE_ROLE_KEY` on the server. |
| **Roles and permissions** | Built-in roles (Administrator, Editor, Author, Sales, No access) plus your own: tick what each role may do in pages, menus, scrapers, guides, media, leads, settings, email, users and roles. |
| **Profile** | Name, photo, password and sign-in email. |

### Free-pilot form emails

Each submission is saved as a lead, and then (when *Settings → Email* is switched on) the team gets an email with every field. Replying to it answers the sender directly. An optional auto-reply confirms receipt to the sender. Emails go out after the visitor sees "Thanks", so a slow mail server never delays the form. If sending fails, the lead is marked *failed* with the reason. The form allows 3 submissions per email address and per IP every 10 minutes; IPs are stored only as a keyed hash.

Gmail and Outlook need an app password, and SMTP on port 25 is blocked on Vercel, so use 587 (STARTTLS) or 465 (SSL).

Ctrl/Cmd+S saves, and the CMS warns before you leave with unsaved changes. HTML fields are trusted: anyone with CMS access can add scripts to the site, so only give access to people you trust.

## Customers, credits and the API

Customers sign up at `/signup` and use `/account`: balance, plans, the three Shopee lookups and history. Staff manage them in the CMS under **Customers**, **Billing** and **API** (permissions *See* / *Manage* under Billing; administrators have both).

### Set it up
1. Run `supabase/migrations/0007_credits.sql`, then turn sign-ups on (see *Connect Supabase*, step 3).
2. Run `supabase/migrations/0011_api_accounts.sql`. Each customer then gets their own account on both APIs (on email confirmation, or at their first lookup). For the CMS **API** screen, also register one service account on **each** API (`POST /auth/register` with `{"email","password"}`), using the same email and password.
3. Set on the server (`.env.local`, and Vercel): `SCRAPLEX_PRODUCT_API_URL`, `SCRAPLEX_SELLER_API_URL`, `SCRAPLEX_API_EMAIL`, `SCRAPLEX_API_PASSWORD`. `SUPABASE_SERVICE_ROLE_KEY` is required.
4. In the CMS: **Billing → Plans**, add your plans and the "How customers pay" text; **Billing → Prices**, check the credits per operation; **API**, check both show *Active*.

### How it behaves
- Credits belong to the user and never expire. Each purchase adds to the balance.
- Without Stripe, payments are manual: the customer pays you outside the site and submits the reference; **Confirm** in Billing adds the credits once.
- With Stripe on, customers pay by card (see below). The manual way stays available beside it while the "How customers pay" text is filled in.
- Buying the current plan again moves its end date forward. A different plan replaces it and starts a new period. Nothing renews by itself. An ending or cancelled subscription doesn't touch credits.
- Credits are taken before an API call and returned if it fails or finds nothing. A call that never finishes is refunded after 15 minutes. Each customer can make 20 calls a minute.
- A category lookup can take up to 5 minutes; check that your Vercel plan allows functions that long.
- Balances only change through the database functions in `0007_credits.sql`, and every change is a row in `credit_transactions`, which can't be edited. Accounts with history can be suspended but not deleted.

### Card payments with Stripe (optional)
1. Run `supabase/migrations/0009_decimal_credits.sql` and then `0010_stripe.sql`.
2. In Stripe, add a webhook endpoint `https://<your site>/api/stripe/webhook` with the events `checkout.session.completed` and `checkout.session.async_payment_succeeded`.
3. In the CMS, as an administrator: **Billing → Stripe**, paste the secret key and the webhook signing secret, and turn card payments on. Try it with test keys first.

Each payment buys one period; nothing is charged automatically. A refund made in Stripe doesn't remove credits, so remove them on the customer's page.

### Tests
`npm test` (API client and charging flow) and `npm run test:db` (money rules; needs local PostgreSQL binaries, set `PG_BIN` if they aren't in `/usr/lib/postgresql`).

## How it fits together

```
src/app/(site)/          public site (own root layout, site.css)
  [[...slug]]/           every CMS page, including /
  scrapers/[slug]/       scraper template
  guides/[slug]/         guide template
src/app/(cms)/           /login and /admin (own root layout, admin.css)
src/app/api/admin/*      CMS API: checks the session, writes to Supabase, refreshes cached pages
src/app/(cms)/account    customer area (/signin, /signup beside it)
src/lib/scraplex-api/    the two scraper APIs: client, settings, operations
src/lib/billing/         credits: database calls and the charge-run-refund flow
src/app/api/leads        free-pilot form submissions and their emails (src/lib/mail.ts)
src/app/sitemap.ts, robots.ts
src/proxy.ts             refreshes the Supabase session; guards /admin and /api/admin
src/components/sections/ one component per section type (+ index.tsx registry)
src/components/admin/    CMS UI; fields.tsx renders any schema as a form
src/lib/cms/schemas.ts   the editable fields of every section, scraper, guide and setting
src/lib/store/api.ts     RTK Query API slice
src/lib/data.ts          public reads (falls back to src/lib/seed when Supabase isn't set up)
src/lib/seed/            starting content
supabase/migrations/     database schema, RLS and storage
scripts/seed.ts          `npm run seed`
```

### Add a section type

1. Add its fields to `SECTION_TYPES` in `src/lib/cms/schemas.ts`. The CMS form appears automatically.
2. Add a renderer under the same key in `RENDER` in `src/components/sections/index.tsx`.

### Roles and permissions

A role is a list of permissions such as `pages.edit` (all names are in `src/lib/permissions.ts`). The rules are enforced three times: the CMS hides what a role can't do, the API refuses it, and Postgres row-level security (`0003_roles.sql`) refuses it again, so a bug in one layer doesn't open the data.

- **Drafts vs. live:** *Create and edit drafts* only covers drafts. Changing anything that is live (or making it live) needs *Publish* too. Authors write drafts; editors publish them.
- **No escalation:** you can only give out, edit or remove roles and users whose permissions you have yourself. Nobody can change their own role or disable themselves, and the last active administrator can't be removed.
- **Administrator** always has every permission. **No access** has none; anyone who signs up on their own lands there.
- **Disabling** an account blocks sign-in at once and empties the user's permissions, so their open session stops working too.
