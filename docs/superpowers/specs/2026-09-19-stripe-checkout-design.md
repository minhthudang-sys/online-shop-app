# Phase 3: Stripe Checkout + Webhook-created Orders

Status: implemented on branch `checkout-phase3`; real sandbox payment and webhook redelivery verified 2026-09-19
Date: 2026-09-19
Builds on: Phase 2 storefront (branch `storefront-phase2`; not yet on `master`)

## 1. Goal

A customer can press **Buy Now** on a product page, pay through Stripe Checkout
(sandbox), and the shop owner sees a **paid order** in the Payload admin.

Two non-negotiable rules (from `CLAUDE.md` and the Phase 3 brief):

1. **The server owns the price.** The browser sends only a `productId`. The
   server re-reads the product from Payload and uses its `priceInCents`.
2. **A paid order exists only because a signature-verified Stripe webhook said
   so.** Reaching the success page proves nothing and creates nothing.

## 2. Scope

**In**

- `stripe` SDK, env vars, one shared Stripe client module.
- Buy Now: a `<form>` bound to a Server Action that creates a Checkout Session
  and redirects to Stripe.
- `orders` Payload collection.
- `POST /api/stripe/webhook`: verify signature, idempotently create an order.
- A minimal, neutral `/checkout/success` page.
- `proxy.ts` exemption for `/checkout`.
- Tests (section 9).

**Out (deliberately)**

- The database-backed success page that reads and displays the order
  (planned Phase 5). Phase 3's success page never reads order state.
- Cart, quantity > 1, multiple products, shipping address, tax, coupons,
  refunds, delayed/async payment methods, emails beyond Stripe's own receipt.
- Any change to Phase 2 storefront behaviour other than wiring the Buy Now
  button.

## 3. Current state relevant to this phase (as found)

- `app/(app)/products/[slug]/page.tsx:96` renders a permanently `disabled`
  "Buy Now" / "Sold Out" `<button>`.
- `lib/products.ts` reads through the Payload Local API with
  `overrideAccess: false`. `priceInCents` is an integer. Currency is
  hard-coded **USD** in `lib/format.ts`.
- `proxy.ts` sends unauthenticated requests to Supabase login except for
  `_next`, `admin`, `api`, `products` and static assets. `/api/*` is already
  exempt (webhook is safe); `/checkout` is not.
- Payload's catch-all lives at `app/(payload)/api/[...slug]`. Next route
  groups only conflict on *identical* URL paths; `/api/stripe/webhook` is a
  static path and takes precedence over the catch-all. Verified in the
  route-groups docs; confirmed again by a smoke test (section 9).
- Payload's Postgres adapter turns a unique-constraint violation (`23505`)
  into a `ValidationError` whose `data.errors[0].path` is the field name
  (`@payloadcms/drizzle/dist/upsertRow/handleUpsertError.js`).
- No Stripe package, no `STRIPE_*` env vars, no orders collection.

## 4. Configuration

| Var | Where | Notes |
|---|---|---|
| `STRIPE_SECRET_KEY` | server only | Sandbox key (`sk_test_...`). Never `NEXT_PUBLIC_`. |
| `STRIPE_WEBHOOK_SECRET` | server only | `whsec_...`. Local (`stripe listen`) and the dashboard-registered endpoint have **different** secrets; each environment gets its own. |
| `SITE_URL` | server only | e.g. `http://localhost:3000`. Used to build `success_url`. Deliberately an env var, not derived from request headers. |

Set locally in `.env.local` and on Vercel via `vercel env`. Stripe is only
imported from server files (`lib/stripe.ts`, the action, the webhook route).

## 5. Checkout flow (Approach A: form + Server Action)

```
Product page  --<form action=buyNow>{productId}-->  Server Action
   Server Action:
     1. validate productId (positive integer)
     2. product = Payload Local API findByID, overrideAccess:false
     3. unknown or invalid `productId` -> redirect to `/` (there is no product
        page to return to); sold-out -> redirect to that product's page (no session)
     4. stripe.checkout.sessions.create({
          mode: 'payment',
          line_items: [{ quantity: 1, price_data: {
              currency: 'usd',
              unit_amount: product.priceInCents,      // server-side price
              product_data: { name: product.name } } }],
          metadata: { productId, productName },        // set by us, echoed in webhook
          success_url: `${SITE_URL}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
          cancel_url:  `${SITE_URL}/products/${product.slug}`,
        })
     5. redirect(session.url)   // outside any try/catch
```

Decisions:

- **Only `productId` crosses the trust boundary.** No price, name, quantity or
  currency is read from the form. Quantity is fixed at 1.
- **`price_data` (inline) rather than pre-created Stripe Prices.** The
  Payload CMS is the single source of truth for products and prices; owner
  edits apply instantly with no Stripe-side sync. Trade-off: no products in
  the Stripe dashboard catalogue. Acceptable for this prototype.
- **Sold-out re-check on the server.** The button is `disabled` in the UI, but
  the action independently rejects out-of-stock products (a disabled button is
  not a security control).
- **`cancel_url` is the product page.** No separate cancel page needed.
- **`success_url` carries `{CHECKOUT_SESSION_ID}` now**, so the URL contract
  Phase 5 needs already exists. Phase 3's page ignores the parameter.
- **Errors:** unknown or invalid `productId` -> redirect to `/` (there is no
  product page to return to); sold-out -> redirect to that product's page (which
  already shows the sold-out state). A Stripe API failure is logged and
  re-thrown to Next's default error handling. No custom error UI (YAGNI).
- **Double-click** may create two Sessions. Harmless: unpaid Sessions expire
  and only paid Sessions ever produce orders.
- Server Actions are public POST endpoints: the action validates its input as
  untrusted even though the form is ours.

## 6. `orders` collection

`collections/Orders.ts`, registered in `payload.config.ts`.

| Field | Type | Notes |
|---|---|---|
| `stripeSessionId` | text | `required`, **`unique`**, `index`. The idempotency key. |
| `status` | select | Options: `paid`. Default `paid`. (Room for `refunded` later; only paid orders are ever created.) |
| `productId` | text | Snapshot of the Payload product id from Session metadata. |
| `productName` | text | Snapshot of the name at purchase time. |
| `quantity` | number | Always 1 for now. |
| `amountTotal` | number | Cents, from `session.amount_total` (what was actually charged). |
| `currency` | text | From `session.currency`. |
| `customerEmail` | text | From `session.customer_details.email`. A snapshot of Stripe's value, deliberately not validated as an email: Payload's email validator can reject addresses Stripe accepts, and a validation failure would lose a paid order. |

Design notes:

- **Snapshots, not a relationship to `products`.** Prices and names change and
  products can be deleted; an order must keep saying what was bought and paid.
  A relationship would also introduce an FK that could make the webhook insert
  fail permanently (and Stripe retry) if a product were deleted between
  checkout and webhook.
- **Access control:** `read` and `delete` = authenticated Payload user
  (the owner); `create` and `update` = `() => false`. Orders cannot be created
  or edited through the REST/GraphQL API or the admin UI. All fields are
  `admin.readOnly`.
- The webhook is the only writer, using the Local API with
  `overrideAccess: true`. This is the one place bypassing access control is
  intended, and it gets a code comment saying so.
- `payload-types.ts` is regenerated. The dev server does not auto-generate it
  here and the `payload generate:types` CLI crashes on this Node version
  (`ERR_REQUIRE_ASYNC_MODULE`), so it was generated with a temporary wrapper
  around Payload's own `generateTypes`. Schema rollout is the hand-run SQL
  script (Phase 2 approach): apply it BEFORE `Orders` is registered in any
  running dev server, because Payload's dev-mode push would otherwise create
  the table without the RLS/revokes.
- The migration also enables RLS on `orders` and revokes `anon`/`authenticated`
  grants. The Supabase Data API currently exposes only `graphql_public`
  (verified 2026-09-19), but new `public` tables inherit full anon grants, so
  this is defence in depth for customer emails.

## 7. Webhook: `app/(app)/api/stripe/webhook/route.ts`

`POST` only. Node runtime (default).

```
raw = await request.text()                 // raw body; never request.json()
sig = request.headers.get('stripe-signature')
missing sig                                -> 400
stripe.webhooks.constructEvent(raw, sig, STRIPE_WEBHOOK_SECRET)
  throws                                   -> 400   (nothing else runs)
event.type !== 'checkout.session.completed'-> 200   (ignored, no retry)
session.payment_status !== 'paid'          -> 200   (ignored; async methods out of scope)
session.metadata.productId missing         -> 200   (not a session we created; logged)
create order via Local API
  ok                                       -> 200
  ValidationError on stripeSessionId       -> 200   (duplicate delivery, already processed)
  any other error                          -> 500   (Stripe retries; logged as event id, error name and SQLSTATE only, never PII)
```

Idempotency: the **unique index is the guarantee**. A `find` by
`stripeSessionId` before creating is only a fast path that avoids a noisy
error on ordinary redeliveries; if two deliveries race past it, the loser hits
the unique violation and is treated as "already processed". Check-then-create
alone would allow two orders.

Trust: the order's amount, currency and email come from the
signature-verified event, i.e. what Stripe actually charged. Product id and
name come from metadata that our server wrote at Session creation.

Response-code rationale: 4xx only for requests that fail verification; 200
for anything valid-but-not-actionable so Stripe stops retrying; 500 only for
genuine transient failures worth retrying.

Checkout is restricted to `payment_method_types: ['card']`, so
`payment_status` is always `paid` when `checkout.session.completed` fires.
Delayed/async payment methods (and the `checkout.session.async_payment_succeeded`
event) remain out of scope by construction, not by hope.

## 8. Success page and proxy

- `app/(app)/checkout/success/page.tsx`: static copy, e.g. "Thank you —
  we're confirming your payment." It reads no query params and no database,
  and never says the order is confirmed or paid.
- `proxy.ts` matcher: add `checkout` to the exclusion list (same reason
  `products` was added in Phase 2).

## 9. Testing

Only Playwright is installed, so all automated tests run through it. No new
test framework.

**Webhook (API tests, no Stripe network needed).** Payloads are signed
locally with `stripe.webhooks.generateTestHeaderString` and the test
`STRIPE_WEBHOOK_SECRET`. Order state is read back through `pg` directly
(`tests/helpers/orders-db.ts`), scoped to `cs_test_e2e_` session ids. Test Sessions use unique `cs_test_e2e_<random>` ids and are cleaned up.

- Route reachable and not swallowed by Payload's catch-all (smoke).
- Missing signature -> 400, no order.
- Bad signature -> 400, no order.
- Valid paid `checkout.session.completed` -> 200, exactly 1 order with the
  right amount, currency, email, snapshot fields.
- **Same event delivered twice -> exactly 1 order** (headline idempotency
  test); also two *concurrent* deliveries -> 1 order.
- `payment_status: 'unpaid'` -> 200, no order.
- Unrelated event type -> 200, no order.

**Checkout action (needs sandbox keys + network).**

- In-stock product: click Buy Now -> browser ends up on
  `checkout.stripe.com`.
- Sold-out product: button disabled; and with the `disabled` attribute
  stripped in the page and the form submitted, the user stays on the product
  page and no Stripe navigation happens (proves the server-side check).
- Price tamper: a `price` field injected into the form has no effect
  (the created Session's amount equals `priceInCents`).

**Access control.** Anonymous REST `POST /api/orders` -> denied; anonymous
`GET /api/orders` -> denied.

**Manual end-to-end (once).** `stripe listen --events checkout.session.completed
--forward-to localhost:3000/api/stripe/webhook`, pay with `4242 4242 4242 4242`, confirm
one paid order in `/admin`, then `stripe events resend` and confirm still one.

## 10. Acceptance criteria

- Buy Now on an in-stock product opens Stripe Checkout showing the price
  stored in Payload; changing the price in the admin changes what Checkout
  shows with no code change or redeploy.
- Paying with the sandbox test card results in exactly one `paid` order in
  the Payload admin, created by the webhook.
- Visiting `/checkout/success?session_id=anything` without paying creates no
  order and displays no "confirmed/paid" claim.
- Redelivering the same event never creates a second order.
- Bad/missing signatures are rejected with 400 and write nothing.
- A sold-out product cannot start a Checkout Session, even with the button
  re-enabled client-side.
- Anonymous users cannot create, read or modify orders.
- No `STRIPE_SECRET_KEY`/`STRIPE_WEBHOOK_SECRET` value appears in the client
  bundle (grep the `.next/static` output for `sk_test` / `whsec_`).
- Typecheck, lint, production build and the Playwright suite pass.

## 11. Risks and open items

1. **Base branch.** Phase 3 depends on `storefront-phase2`, which is not
   merged to `master` and has uncommitted edits in its worktree. Phase 2
   must be committed and merged first (or Phase 3 branched from it).
2. **Stripe SDK API surface.** Installed version will be checked against the
   Stripe docs when implementing (e.g. sync vs async `constructEvent`
   variant); the shape above is the intent, not a pinned signature.
3. **Deployment protection.** If Vercel Deployment Protection is enabled on
   the deployment that receives webhooks, Stripe's request will get a
   401/redirect. The deployed webhook endpoint must be reachable (production
   domain, or a protection bypass for that path).
4. **Payload catch-all vs webhook route.** Believed fine from the docs;
   the smoke test is the proof.
5. **Schema rollout for `orders`.** The hand-run SQL in
   `scripts/2026-09-19-create-orders-table.sql` (Phase 2 approach); applied and
   verified.
   Fresh-database bootstrap order (the hand-run scripts are deltas on top of
   tables Payload originally created): (1) let Payload create the base schema
   (dev-mode push against the empty database), (2) run
   `scripts/2026-09-19-migrate-products-schema.sql`, (3) run
   `scripts/2026-09-19-create-orders-table.sql`, (4) re-run
   `scripts/check-public-schema-grants.sql` and the `orders` RLS/grants check.
   Adopting Payload migrations is the longer-term fix once the CLI/Node issue
   above is resolved.
   Step (1) must run at the Phase 2 config, i.e. before `Orders` is registered;
   otherwise push creates the final schema and both scripts fail with
   "already exists".
6. **Currency** stays USD (`lib/format.ts`, product field description); the
   Checkout Session uses the same constant so display and charge cannot
   diverge. Multi-currency is out of scope.
7. **Build environment.** `lib/stripe.ts` throws at import when
   `STRIPE_SECRET_KEY` is unset, and `next build` imports route modules while
   collecting page data, so the env vars must exist in the Vercel BUILD
   environment, not only at runtime.
8. **Preview deployments.** Preview URLs share one `SITE_URL` and receive no
   webhooks (the dashboard endpoint targets one URL), so a payment made on a
   preview never produces an order. Acceptable for a prototype; only
   production has a webhook endpoint.

## 12. Files

- Create: `lib/stripe.ts`, `lib/orders.ts`, `collections/Orders.ts`,
  `app/(app)/products/[slug]/actions.ts` (the `buyNow` Server Action),
  `app/(app)/api/stripe/webhook/route.ts`,
  `app/(app)/checkout/success/page.tsx`,
  `scripts/2026-09-19-create-orders-table.sql`, `tests/webhook.spec.ts`,
  `tests/checkout.spec.ts`, `tests/orders-access.spec.ts`,
  `tests/helpers/orders-db.ts`, `tests/helpers/stripe-events.ts`.
- Modify: `app/(app)/products/[slug]/page.tsx` (wire the Buy Now form),
  `payload.config.ts` (register `Orders`), `payload-types.ts` (regenerate),
  `proxy.ts` (exempt `/checkout`), `lib/format.ts`, `lib/products.ts`
  (`getProductById`), `playwright.config.ts`, `tests/product-detail.spec.ts`,
  `package.json` / `package-lock.json` (`stripe`, `pg`, `@types/pg`),
  `.env.local` / Vercel env (new vars).
- Untouched: `collections/Products.ts`, Supabase auth pages,
  `app/(payload)/*`.
