# CLAUDE.md

## Coffee Drip Bag Shop

This project is a prototype online shop for our coffee drip bag brand.

Customers can browse a small catalogue of coffee drip bags and purchase
products using Stripe Checkout.

The shop owner manages products through a Payload CMS admin interface
without editing code or redeploying the application.

Products include a name, price, description, image and stock status.

Payments use Stripe's sandbox environment.

An order must never be considered paid because the customer reaches
the success page. Paid orders are created only after a Stripe webhook
has been received and its signature verified.

## Sprint project requirements (Turing College: "Ship Your Own Online Shop")

The shop is called TWOGATHER. Live at https://online-shop-app-khaki.vercel.app.
It needs both halves: a CMS the owner edits, and a Stripe payment. Keep both.

**CMS catalogue (Payload, inside the Next.js app)**
- `products` has name, `priceInCents`, description, an uploaded `image`
  (Media, stored in Vercel Blob), plus origin, tasting notes, process, roast
  and `inStock`.
- Anyone can read products. Only a logged-in admin can create, edit or delete
  them. Do not loosen `access` on `products`, `media` or `orders`.
- Owner edits must go live with no redeploy: `/shop` is `force-dynamic` and the
  product hooks revalidate the other pages.
- Unticking `inStock` shows "Sold out" and the checkout action must refuse it.

**Stripe Checkout (sandbox only)**
- Hosted Checkout with test keys only (`sk_test_`). Never use live keys.
- The browser sends only a product ID. Price and name are always re-read from
  Payload on the server.
- Test cards: `4242 4242 4242 4242` succeeds, `4000 0000 0000 0002` declines.

**Paid orders (see rule above)**
- Only `app/(app)/api/stripe/webhook/route.ts` creates orders, after
  `constructEvent` verifies the signature on the raw body and
  `payment_status` is `paid`.
- `orders` has `create` and `update` set to `false`. `lib/orders.ts` writes with
  the Local API and `overrideAccess: true`; that is the only writer.
- Orders are idempotent: `stripeSessionId` is unique. Keep it that way.
- `/checkout/success` stays static. It must not read the query string or
  database or claim the order is paid.

**Secrets and deployment**
- Every secret lives in environment variables, never in the repository:
  `DATABASE_URL`, `PAYLOAD_SECRET`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`,
  `SITE_URL`, `BLOB_READ_WRITE_TOKEN`. `.env*.local` is gitignored.
- Never print, log or commit a secret value. Check names and prefixes only.
- Deployed on Vercel, with one Supabase project shared by local and live. The
  Playwright suite therefore writes to the live database; test orders use
  session IDs starting `cs_test_e2e_`.

**Agent skills**
- Payload skills (`.claude/skills/payload`, locked in `skills-lock.json`) and
  the Stripe plugin (`stripe@claude-plugins-official`) are installed. Consult
  them before changing Payload or Stripe code instead of relying on memory.

**Optional tasks completed:** sold-out state from the admin panel, and an Orders
collection. Do not regress them.

**Commands:** `npm run dev`, `npm run build`, `npm run lint`,
`npm run test:e2e`. Local webhooks:
`stripe listen --events checkout.session.completed --forward-to localhost:3000/api/stripe/webhook`.

---

Behavioral guidelines to reduce common LLM coding mistakes. Merge with project-specific instructions as needed.

**Tradeoff:** These guidelines bias toward caution over speed. For trivial tasks, use judgment.

## 1. Think Before Coding

**Don't assume. Don't hide confusion. Surface tradeoffs.**

Before implementing:

- State your assumptions explicitly. If uncertain, ask.
- If multiple interpretations exist, present them - don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- If something is unclear, stop. Name what's confusing. Ask.

## 2. Simplicity First

**Minimum code that solves the problem. Nothing speculative.**

- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for impossible scenarios.
- If you write 200 lines and it could be 50, rewrite it.

Ask yourself: "Would a senior engineer say this is overcomplicated?" If yes, simplify.

## 3. Surgical Changes

**Touch only what you must. Clean up only your own mess.**

When editing existing code:

- Don't "improve" adjacent code, comments, or formatting.
- Don't refactor things that aren't broken.
- Match existing style, even if you'd do it differently.
- If you notice unrelated dead code, mention it - don't delete it.

When your changes create orphans:

- Remove imports/variables/functions that YOUR changes made unused.
- Don't remove pre-existing dead code unless asked.

The test: Every changed line should trace directly to the user's request.

## 4. Goal-Driven Execution

**Define success criteria. Loop until verified.**

Transform tasks into verifiable goals:

- "Add validation" → "Write tests for invalid inputs, then make them pass"
- "Fix the bug" → "Write a test that reproduces it, then make it pass"
- "Refactor X" → "Ensure tests pass before and after"

For multi-step tasks, state a brief plan:

```
1. [Step] → verify: [check]
2. [Step] → verify: [check]
3. [Step] → verify: [check]
```

Strong success criteria let you loop independently. Weak criteria ("make it work") require constant clarification.

---

**These guidelines are working if:** fewer unnecessary changes in diffs, fewer rewrites due to overcomplication, and clarifying questions come before implementation rather than after mistakes.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
