# Credits, subscriptions and Scraplex API: design and plan

**Goal:** customers sign up, buy plans, receive credits that never expire, and spend them on our Shopee APIs. Admins manage it all in `/admin`.

## Approaches considered
1. **Ledger and money rules in Postgres functions, called by Next.js with the secret key (chosen).** Atomic, row-locked, testable against a real database.
2. Balance logic in route handlers with supabase-js: no transactions, so races and half-writes are possible.
3. A separate billing service: more to host for no gain at this size.

## Decisions
- Customers are Supabase users with CMS role `none` and `profiles.is_customer`. They use `/signin`, `/signup`, `/account`. Staff keep `/login`, `/admin`.
- Permissions: `billing.view`, `billing.manage`. Customers can only read their own rows; all money writes go through functions executable by `service_role` only.
- Payments are manual first: the customer submits a transaction reference, an admin confirms. `payments.provider` and `confirm_payment()` are the seam for a gateway and its webhook.
- Plans are monthly or yearly one-off purchases. Same plan again extends the end date; a different plan replaces the current one. Credits always add.
- Credits are taken before a call and refunded if it fails or returns nothing. Calls stuck `pending` for 15 minutes are refunded.
- Default prices: product details 1, category top sales 5 per page (max 10 pages), seller top products 2. 20 calls per user per minute.
- API jobs (profile login, seller scrape, direct fetch) are staff-only.
- Env: `SCRAPLEX_PRODUCT_API_URL`, `SCRAPLEX_SELLER_API_URL`, `SCRAPLEX_API_EMAIL`, `SCRAPLEX_API_PASSWORD`.

## Out of scope (set aside by the owner)
API-side hardening (HTTPS, closing registration) and capacity planning.

## Layout
| Part | Files |
|---|---|
| Database | `supabase/migrations/0007_credits.sql` |
| API integration (no credit logic) | `src/lib/scraplex-api/{config,client,operations}.ts` |
| Credit logic | `src/lib/billing/{service,run,types}.ts` |
| Customer API and pages | `src/app/api/account/*`, `src/app/(cms)/{account,signin,signup}`, `src/components/account/*` |
| Admin API and pages | `src/app/api/admin/billing/*`, `src/app/(cms)/admin/{customers,billing,api}`, `src/components/admin/screens/Billing.tsx` |

## Tasks (each test-first where there is behaviour)
1. Migration and database tests (`tests/db`): idempotent payment confirm, no negative balance under parallel calls, refund once, carry-over (1000, use 600, buy 1000 = 1400), customers cannot write or call money functions.
2. API client and operations (`tests/api.test.ts`): login and token reuse, re-login on 401, retry on 502/503 and connection failure only, timeout, input validation.
3. Run flow (`tests/run.test.ts`): reserve, call, settle; refund on failure and empty result; same request key never charges twice.
4. Customer API and pages.
5. Admin API and pages.
6. End to end against a local Postgres, PostgREST, an auth stub and a fake upstream API; README and `.env.example`.

## Review focus
- Double click or retry on "Run" charges once.
- Server timeout mid-call leaves no credits stranded.
- Admin confirming one payment twice allocates once.
- A suspended customer cannot spend, even with an open session.
- A signed-up customer sees nothing in the CMS and nobody else's data.
