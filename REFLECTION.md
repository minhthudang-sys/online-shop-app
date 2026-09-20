# Reflection: Ship Your Own Online Shop

The project is TWOGATHER, an online shop for a coffee brand. It runs live at
https://online-shop-app-khaki.vercel.app. This file shows the evidence for each
task requirement, how the project was built, the problems that came up and how
they were resolved, and what was left out. The [README](README.md) covers how to
run and use the shop.

## Evidence

### 1. Owner-editable catalogue, live with no redeploy

In the admin panel (`/admin/collections/products/5`) I edited the House Blend
coffee beans product: added a line to the description and unticked **In Stock**.
The "Updated successfully" message is visible.

![Admin edit of the product, with the description edit and the In Stock checkbox marked](docs/evidence/1_CMS-edit-admin-view.png)

The live `/shop` page before the edit (Buy Now available, old description), then
after it, on the same URL with no deployment in between (new description and a
*Sold out* button):

![Live shop page before the edit](docs/evidence/1_CMS-edit-product-page-before.png)

![Live shop page after the edit, showing the new description and Sold out](docs/evidence/1_CMS-edit-product-page-after.png)

This also demonstrates the optional **sold-out state** task. The product was put
back in stock afterwards.

### 2. Successful purchase, recorded only by the verified webhook

Stripe's hosted Checkout in the sandbox, paying with the success card
`4242 4242 4242 4242`:

![Stripe Checkout with the success card 4242, payment completed](docs/evidence/2_Stripe-checkout-sucess-card-details.png)

The thank-you page. It says the payment is being confirmed and makes no claim
that the order is paid, because reaching this page proves nothing:

![Thank-you page reading "We're confirming your payment with Stripe"](docs/evidence/2_Stripe-checkout-sucess-thank-you-page.png)

The order in the admin **Orders** list. Its Stripe session ID
(`…q47TiKIgzFtsSSrSQboD3yZxoXjThAICyG5t60gIg835EDQtM`) matches the `session_id`
in the thank-you page URL above, so this order belongs to that payment:

![Orders list in the admin panel with the new paid order highlighted](docs/evidence/2_Stripe-checkout-sucess-order-admin-view.png)

The mechanism behind it: Stripe's own delivery of `checkout.session.completed`
to the live webhook endpoint, answered with HTTP 200 and
`{"received": true, "result": "created"}`:

![Stripe Workbench showing the webhook delivery with status 200 OK](docs/evidence/4_Stripe-webhook-delivery-200.png)

### 3. Declined card leaves nothing marked paid

The decline card `4000 0000 0000 0002` is rejected on Stripe's page ("Ihre
Kreditkarte wurde abgelehnt", the browser's language is German). The customer
stays on Checkout, no completion event is sent, and no order is created: there
is no row for `testbuy2@test.shop` in the Orders list above.

![Stripe Checkout showing the card declined error](docs/evidence/2_Stripe-checkout-decline.png)

### 4. Secrets are in Vercel, not in the repository

Vercel's Environment Variables page. The Stripe keys, `SITE_URL`, the database
URL and the Blob token are stored as **Sensitive** (lock icon), so their values
cannot be read back, even by the project owner.

![Vercel environment variables page showing Sensitive variables](docs/evidence/3_Vercel-environment-variables.png)

`.env.local` is gitignored. I searched every git revision for Stripe keys,
webhook secrets, Blob tokens and database URLs and found none.

## How it was built

I directed Claude Code, with the Payload skills and the Stripe plugin installed
first so it worked from current guidance. Both went in on 16 September, in the
initial commit (`skills-lock.json` and `.claude/skills/payload`) and the plugin
install the same afternoon, before the first Payload code on 18 September and
the first Stripe code on 19 September. Each phase followed the same loop:
a design spec, an implementation plan, the implementation with tests, and a
review pass, all kept in `docs/superpowers/`. The work landed through three
pull requests: the storefront and CMS catalogue, Stripe Checkout with the
webhook and Orders collection, and a storefront redesign. The deployment to
Vercel followed its own spec, including acceptance checks run against the live
URL.

## Problems and how they were resolved

- **Interactive schema push.** Payload's development-mode schema push is an
  interactive wizard that could not be scripted safely, so schema changes were
  written as reviewed SQL scripts in `scripts/` and run by hand. A separate
  script checks that Payload's tables are not reachable through Supabase's
  public Data API.
- **A paid order must never be lost.** Payload's email validator would have
  rejected a payment with an unusual customer email, throwing away an order the
  customer had already paid for. The email is therefore stored as plain text.
- **Duplicate and racing webhook deliveries.** Stripe retries deliveries, and two
  can arrive at once. A unique index on the Stripe session ID makes the second
  one a harmless duplicate, and tests cover the concurrent case.
- **The first deployments failed.** Two early Vercel builds failed with
  `STRIPE_SECRET_KEY is not set`: the Stripe client throws at import and the
  build imports the webhook route. The specification had already flagged this
  risk. Setting the variables in Vercel fixed it.
- **A secret stored in the wrong place.** Vercel flagged
  `BLOB_READ_WRITE_TOKEN` because it was stored as a readable variable. I
  rotated the token, re-stored it as Sensitive, redeployed, and confirmed an
  image upload still worked. In the process I noticed my local copy had a stray
  character from pasting, which would have broken local uploads.

## Optional tasks

Two were completed and are demonstrated above: the **sold-out state** controlled
from the admin panel, and the **Orders collection**, which only the verified
webhook can write to.

## What I did not do

- A confirmation page listing what was bought. The thank-you page is
  deliberately neutral, since nothing on it can prove payment.
- Separate development and production databases. One Supabase project serves
  both, so the end-to-end tests write to the live database (their orders use
  `cs_test_e2e_` session IDs).
- A custom domain, an instant-rollback rehearsal, a scheduled health check, a
  go-live plan, a migration flow beyond the hand-run SQL, or a CI/CD pipeline.
- Removing the Supabase starter's unused `/auth/*` and `/protected` routes. The
  Payload admin is the only admin login.
- No `pk_test_` key is used: Checkout redirects to Stripe's hosted page, so the
  publishable key is never needed in the browser.

## What I would do next

Move to two Supabase projects so tests never touch live data, adopt Payload
migrations in place of hand-run SQL, and remove the unused starter routes.
