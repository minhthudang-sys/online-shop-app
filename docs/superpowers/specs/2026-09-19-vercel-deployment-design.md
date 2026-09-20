# Deploy the shop (with Stripe Checkout) to a live Vercel URL

Date: 2026-09-19 · Status: draft, awaiting approval

## 1. Goal

`https://online-shop-app-khaki.vercel.app` serves the Phase 3 shop from `master`:
Buy Now opens Stripe Checkout (sandbox), and a paid order appears in the Payload
admin **only** after a signature-verified Stripe webhook. Deployed with the
Vercel CLI. No source changes are expected.

## 2. Current state (verified 2026-09-19)

- Vercel project `online-shop-app`, team `team-minh`, already linked
  (`.vercel/project.json`), Next.js preset, Node 24.x, root `.`.
- Production currently serves `master` at Phase 2 (catalogue, **no Stripe**).
  Home and `/admin` return 200.
- Env vars already on Vercel: `DATABASE_URL` (Production), `PAYLOAD_SECRET`,
  `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`,
  `BLOB_READ_WRITE_TOKEN` (all environments).
- **Missing on Vercel:** `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `SITE_URL`.
- Checkout code is on `checkout-phase3`, **not yet on `master`**. That branch's
  worktree is still being edited by another session.
- Vercel CLI installed: 59.5.0 (latest is 59.23.2). Logged in as `minhthudang-sys`.

## 3. Decision: release path

Deploy from a **clean `master` after Phase 3 is merged**. No deploy from the
`checkout-phase3` worktree or from this branch (`storefront-redesign`).

**Gate 0 (blocks everything below):** Phase 3 is finished, pushed and merged to
`master`. Verified by `git show origin/master:app/(app)/api/stripe/webhook/route.ts`
succeeding. Until then this spec is parked.

## 4. Steps

Each step is verified before the next starts.

1. **Preflight.** Fresh clone/worktree at `origin/master`, clean `git status`.
   Run `npm ci`, `npm run lint`, `npm run build` locally against the
   Vercel-pulled env to catch build failures before uploading. The build needs
   `STRIPE_SECRET_KEY` because `lib/stripe.ts` throws at import.
2. **Database.** Confirm the `orders` table (from
   `scripts/2026-09-19-create-orders-table.sql`) exists in the database the
   production `DATABASE_URL` points to, with the RLS/grants check from the
   Phase 3 spec. If missing, run that script. **This writes to the production
   database, so it needs its own confirmation.**
3. **Stripe sandbox webhook endpoint.** Create an endpoint at
   `https://online-shop-app-khaki.vercel.app/api/stripe/webhook`, subscribed to
   `checkout.session.completed` only (Checkout is card-only). Its `whsec_…` is
   different from the `stripe listen` secret in `.env.local`; **do not reuse the
   local one.** Requires `stripe login` (sandbox account).
4. **Env vars, Production only** (`vercel env add <NAME> production`):
   - `STRIPE_SECRET_KEY`: the sandbox `sk_test_…` key. Piped from `.env.local`
     to stdin, never printed or logged; only the `sk_test_` prefix is checked.
   - `STRIPE_WEBHOOK_SECRET`: the `whsec_…` from step 3, piped from the API
     response.
   - `SITE_URL`: `https://online-shop-app-khaki.vercel.app` (exact production
     origin, no trailing slash; used to build Checkout `success_url`).
   - Mark both Stripe secrets Sensitive. Verify with `vercel env ls`.
5. **Deployment Protection check (read-only).** Read the project's protection
   settings (`get_project`). Production must not sit behind Vercel
   Authentication/password, because Stripe cannot deliver through it. If it does,
   stop and decide before deploying. (The live 400 check happens right after
   deploy, see §5.)
6. **Deploy.** Remote build, no `--prebuilt`: `vercel deploy --prod` from the
   clean `master` checkout. Wait for `READY`, record the deployment URL and the
   commit SHA, and confirm the production alias moved.
   **Pause here for an explicit "go" before running this command.**

## 5. Acceptance criteria (on the live URL)

- Home and a product page render products from the database; `/admin` loads.
- Unsigned `POST /api/stripe/webhook` returns **400** (not 401/302/403, which
  would mean protection is intercepting it) and creates no order.
- `/checkout/success?session_id=anything` (no payment) shows no "paid/confirmed"
  claim and creates no order.
- Buy Now on an in-stock product lands on `checkout.stripe.com` showing the
  price stored in Payload. A sold-out product cannot start Checkout.
- Paying with `4242 4242 4242 4242` produces **exactly one** `paid` order in the
  admin, created by the webhook. Resending the same event from Stripe leaves
  still one.
- `sk_test_` / `whsec_` do not appear in any static JS chunk served by the site.
- Stripe dashboard shows the webhook endpoint with a successful (2xx) delivery.

The test payment can be driven with Playwright MCP or done by hand. Its order
is real data in the shared database. It is deleted from the admin afterwards, on
request.

## 6. Rollback

`vercel rollback` re-points production to the previous deployment (the current
Phase 2 build). Also disable the Stripe endpoint. The `orders` table and any
test orders are untouched by a rollback.

## 7. Confirmation gates during execution

| Gate | Why |
|---|---|
| Approval of this spec | Nothing is executed before it |
| DB migration (step 2, only if needed) | Writes to production data |
| Stripe endpoint + Vercel env writes (steps 3–4) | External state, secrets |
| `vercel deploy --prod` (step 6) | Publishes to the live URL |

## 8. Out of scope

Custom domain, Stripe live mode, CI/CD (GitHub Actions / Git-push deploys),
Preview-environment config, the storefront redesign, upgrading the CLI, and
removing the Supabase tutorial components.

## 9. Risks and assumptions

1. **Same database.** Assumes the Vercel production `DATABASE_URL` and the local
   one point at the same Supabase project. It is Sensitive, so I can't read it.
   If wrong, step 2 is run against the wrong database, so step 2 confirms which
   one before running any SQL.
2. **Preview builds will fail** while `STRIPE_SECRET_KEY` is unset in Preview
   (import-time throw). Not fixed here (out of scope). Affects only non-production
   deploys.
3. **Sandbox only.** Real cards are never charged. Live mode would need new
   keys, endpoint and a fresh acceptance run.
4. **Stripe CLI login** may be needed. If unavailable, step 3 is done in the
   Stripe dashboard instead and the secret is handed over by you.
5. **Serverless DB connections.** A Supabase direct connection string may exhaust
   connections or hit IPv6 limits on Vercel. The current production build already
   reads products, so Phase 2 works; the product-page check in §5 confirms it.
