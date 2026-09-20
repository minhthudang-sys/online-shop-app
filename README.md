# TWOGATHER: Coffee Drip Bag Shop

A small online shop for a coffee drip bag brand, built for the Turing College
sprint project **"Ship Your Own Online Shop"**.

- **Live shop:** https://online-shop-app-khaki.vercel.app
- **Admin panel:** https://online-shop-app-khaki.vercel.app/admin (an admin login for the reviewer is supplied with the submission notes, not in this repo)

Customers browse a small catalogue and pay through Stripe's hosted Checkout.
The owner manages the catalogue in a Payload CMS admin panel, and changes go
live without touching code or redeploying. Payments run in **Stripe's sandbox
only** (test keys): no real card is ever charged.

## Task requirements and where to verify them

| Requirement | How it is met | Evidence |
|---|---|---|
| Shop described in CLAUDE.md | Top of [CLAUDE.md](CLAUDE.md), plus the rules it must keep satisfying | n/a |
| Payload skills and Stripe plugin installed | Payload skills in `.claude/skills/payload` (locked in `skills-lock.json`); Stripe plugin `stripe@claude-plugins-official` enabled in Claude Code | n/a |
| Owner-editable catalogue | Payload `products` collection: name, price, description, uploaded image (plus origin, tasting notes, process, roast, stock status). Public read; only a logged-in admin can create, edit or delete | [admin edit](docs/evidence/1_CMS-edit-admin-view.png), [before](docs/evidence/1_CMS-edit-product-page-before.png), [after](docs/evidence/1_CMS-edit-product-page-after.png) |
| Stripe Checkout, success and decline tested | Hosted Checkout in the sandbox. `4242 4242 4242 4242` completes; `4000 0000 0000 0002` is declined by Stripe and creates no order | [success card](docs/evidence/2_Stripe-checkout-sucess-card-details.png), [thank-you page](docs/evidence/2_Stripe-checkout-sucess-thank-you-page.png), [decline](docs/evidence/2_Stripe-checkout-decline.png) |
| Paid only on a verified webhook | The order is created by `/api/stripe/webhook` after the Stripe signature is verified. The success page is static and never claims payment | [order in admin](docs/evidence/2_Stripe-checkout-sucess-order-admin-view.png), [Stripe delivery, 200](docs/evidence/4_Stripe-webhook-delivery-200.png) |
| Live on Vercel, secrets out of the repo | Deployed to Vercel. Database URL and Stripe keys are Vercel environment variables (Sensitive); `.env.local` is gitignored and no secret is in git history | [Vercel env vars](docs/evidence/3_Vercel-environment-variables.png) |

In the success screenshots the order's Stripe session ID
(`cs_test_a1ChyMg…EDQtM`) is the same in the thank-you page URL and in the
Orders list, tying that order to that payment.

### Optional tasks completed

- **Sold-out state from the admin panel (easy).** Untick "In Stock" on a
  product: the public site shows *Sold out* with a disabled button, and the
  checkout server action also refuses that product.
- **Orders collection in Payload (medium).** Each paid order is a row in
  `orders`, readable by admins only. Nobody can create or edit an order through
  the API or the admin UI; only the verified webhook writes them.

## How a payment works

1. **Buy Now** submits only the product ID to a server action (`buyNow`). The
   price and name are re-read from Payload on the server, never from the
   browser. A sold-out product is refused.
2. The action creates a card-only Stripe Checkout Session and redirects the
   customer to Stripe's hosted page.
3. On success Stripe sends the customer to `/checkout/success`. That page is
   static: it reads no query parameters or database and only says the payment
   is being confirmed.
4. Separately, Stripe calls `POST /api/stripe/webhook` with
   `checkout.session.completed`. The route verifies the signature against the
   raw request body (`stripe.webhooks.constructEvent`), requires
   `payment_status === 'paid'`, and only then writes the order. A unique index
   on the Stripe session ID makes retries and duplicate deliveries safe.
5. A declined card never leaves Stripe's page, so no completion event is sent
   and no order exists.

## Access rules

| Collection | Read | Create / update | Delete |
|---|---|---|---|
| `products` | anyone | logged-in admin | logged-in admin |
| `media` | anyone (public product images) | logged-in admin | logged-in admin |
| `orders` | logged-in admin | nobody (webhook writes via the Local API) | logged-in admin |

## Tech stack

Next.js 16 (App Router), Payload CMS 3 inside the Next.js app, Supabase
Postgres (database only), Vercel Blob (uploaded product images), Stripe
Checkout (sandbox), Tailwind CSS, Playwright tests, deployed on Vercel.

## Environment variables

Names only. Never commit values. Set them in `.env.local` locally and in Vercel
(Production; the Stripe variables must also exist at build time).

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Supabase Postgres connection string used by Payload |
| `PAYLOAD_SECRET` | Payload's signing secret |
| `STRIPE_SECRET_KEY` | Stripe sandbox secret key (`sk_test_…`) |
| `STRIPE_WEBHOOK_SECRET` | Signing secret (`whsec_…`) of the webhook endpoint |
| `SITE_URL` | Public origin, no trailing slash, used for Checkout redirect URLs |
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob token for image uploads |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Used only by the starter's session proxy |

No `pk_test_` key is needed: Checkout is a redirect to Stripe's hosted page, so
the publishable key is never used in the browser.

## Run locally

```bash
npm install
# create .env.local with the variables above
npm run dev          # http://localhost:3000, admin at /admin
```

A fresh database needs its schema created first; the order is in
[the Stripe checkout spec, section 11 item 5](docs/superpowers/specs/2026-09-19-stripe-checkout-design.md).
The first user created at `/admin` becomes the admin.

To test payments locally, forward Stripe events to the app. The `whsec_` the
command prints is your local `STRIPE_WEBHOOK_SECRET`; the endpoint registered in
the Stripe dashboard has a different secret.

```bash
stripe listen --events checkout.session.completed --forward-to localhost:3000/api/stripe/webhook
```

### Stripe test cards

Any future expiry date and any three-digit security code.

| Card | Result |
|---|---|
| `4242 4242 4242 4242` | Payment succeeds |
| `4000 0000 0000 0002` | Card declined |

## Tests

```bash
npm run test:e2e     # Playwright, desktop and mobile
npm run lint
```

The suite covers the storefront, sold-out behaviour, Checkout starting with a
server-side price, and the webhook (missing or wrong signature, paid event,
duplicate and concurrent delivery, unpaid session, unrelated events). It runs
against the database in `.env.local`, which is the same Supabase project as the
live shop; its test orders use IDs starting `cs_test_e2e_`.

## Deployment

Vercel project `online-shop-app`, connected to this GitHub repository: a push
or merge to `master` deploys production, and other branches and pull requests
get preview deployments.
A Stripe sandbox webhook endpoint points at
`https://online-shop-app-khaki.vercel.app/api/stripe/webhook` and is subscribed
to `checkout.session.completed` only. Preview deployments do not receive
webhooks, so a payment made on a preview never produces an order.

## Known limitations

- The success page is deliberately neutral: it does not list what was bought,
  because nothing on it can prove payment. The confirmation-page optional task
  was not attempted.
- One Supabase project serves both local work and the live shop.
- Database schema changes were applied by hand-run SQL in `scripts/` rather than
  Payload migrations.
- The Supabase starter's `/auth/*` and `/protected` routes are unused leftovers.
  The Payload admin is the only admin login.

## Design notes

Design specs and implementation plans are in
[docs/superpowers](docs/superpowers).
