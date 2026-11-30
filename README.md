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
2. **Create the tables**: open *SQL Editor*, paste `supabase/migrations/0001_init.sql` and run it. It creates the tables, row-level security, the `media` storage bucket and the profile trigger. It is safe to run again.
3. **Auth settings** (*Authentication*):
   - *Sign In / Providers → Email*: turn **off** "Allow new users to sign up". CMS users are created by an admin, not by sign-up. Anyone who does sign up gets the role `none` and cannot open the CMS.
   - *URL Configuration*: set the Site URL to your domain and add `https://YOUR-DOMAIN/admin/profile` (and `http://localhost:3000/admin/profile`) to the redirect URLs. Password-reset and email-change links land there.
4. **Environment**: copy `.env.example` to `.env.local` and fill in the URL, the anon (publishable) key, the service role key, and the default admin's email, name and password.
5. **Seed**:
   ```bash
   npm run seed
   ```
   This loads the starting pages, scrapers, guides, menus and settings into empty tables, and creates the default admin user (`ADMIN_EMAIL` / `ADMIN_PASSWORD`). Running it again never overwrites CMS edits; `npm run seed -- --force` does. `npm run seed:sql` prints the content as SQL instead, if you'd rather paste it into the SQL editor (it doesn't create the user).
6. Restart `npm run dev`, sign in at `/login`, and **change the default password** under *Profile*.

## Deploy (Vercel)

Import the repo and set the same variables in *Project → Settings → Environment Variables*: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL`. The service role key and `ADMIN_*` are only needed where you run `npm run seed`; don't add the service role key to Vercel. Preview deployments get a `robots.txt` that blocks crawlers.

## Using the CMS

| Area | What you can do |
|---|---|
| **Pages** | Create pages at any path (e.g. `/pricing`, `/legal/privacy`). A page is a list of sections: add, reorder, duplicate, hide or delete them. Set SEO title, description, social image, "hide from search engines" and Lex's floating tip. Drafts are invisible to visitors. |
| **Section types** | Page hero, rich text, image and text, FAQ list, Ask-Lex chat FAQ, numbered steps, stats, skill bars, values, offer boxes, delivery tiles, data pipeline, call-to-action band, free-pilot form, scraper cards, scraper list with search, guide list with filters, latest guides, live demo studio, pricing calculator, Daraz markets switcher, and the animated home hero. Wrap words in `*asterisks*` in headings to highlight them. |
| **Menus** | Header links (with optional dropdowns) and footer columns. A column or dropdown can fill itself from all scrapers or the latest guides. |
| **Scrapers** | Everything on `/scrapers/<slug>`: intro, price, facts, output fields, inputs, code sample, use cases, FAQ, related scrapers, the live-demo data and the pricing-calculator labels. |
| **Guides** | Articles at `/guides/<slug>`: HTML body with a toolbar and preview, table of contents, FAQ, short answer, SEO. |
| **Media** | Upload images, PDFs and MP4 (up to 10 MB) to Supabase Storage; pick them in any image field or insert them into HTML. |
| **Leads** | Submissions from the free-pilot form: status, private notes, CSV export. |
| **Settings** | Site name, logo letters, header button, footer text, site-wide CTA band, general FAQ, Search Console verification, Google Analytics, default social image, and every heading and label on scraper and guide pages. |
| **Profile** | Name, photo, password and sign-in email. |

Ctrl/Cmd+S saves, and the CMS warns before you leave with unsaved changes. HTML fields are trusted: anyone with CMS access can add scripts to the site, so only give access to people you trust.

## How it fits together

```
src/app/(site)/          public site (own root layout, site.css)
  [[...slug]]/           every CMS page, including /
  scrapers/[slug]/       scraper template
  guides/[slug]/         guide template
src/app/(cms)/           /login and /admin (own root layout, admin.css)
src/app/api/admin/*      CMS API: checks the session, writes to Supabase, refreshes cached pages
src/app/api/leads        free-pilot form submissions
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

### Roles

`profiles.role` is `admin`, `editor` or `none`. Today admins and editors have the same rights; `public.is_editor()` and `public.is_admin()` in the migration are the places to split them later. Only an admin can change someone's role. To add a user: invite them from Supabase *Authentication → Users*, then set their role in the `profiles` table.
