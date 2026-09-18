# Phase 2: Public Storefront (Payload CMS-backed)

Status: approved for implementation planning
Date: 2026-09-18

## 1. Goal

Build the public-facing coffee drip bag storefront (TWOGATHER) reading all
product data from Payload CMS. No hard-coded product data. No Stripe
checkout implementation yet — the architecture must not make that phase
awkward later. Serves both as a real prototype and a Turing College Sprint 4
submission.

## 2. Current architecture (as found)

- Next.js 16.3.4 App Router, on the stock `with-supabase` starter scaffold.
  `app/(app)/page.tsx` is still the starter tutorial homepage; no shop UI
  exists yet.
- Two independent, currently-unrelated auth systems: Payload `Users`
  (`auth: true`, gates `/admin`) and Supabase Auth (`@supabase/ssr`, powers
  an unused login/signup tutorial flow under `app/(app)/auth/*`). Left
  untouched — out of scope for this phase.
- Payload connects to Postgres directly via `DATABASE_URL` (raw driver),
  not through the Supabase client SDK. Supabase is only used today for its
  Auth cookies.
- `collections/Products.ts`: `name`, `price` (number, dollars), `description`,
  `image` (upload relation), `inStock` (checkbox). `read: () => true`
  (public). No `create`/`update`/`delete` override, so it falls back to
  Payload's `defaultAccess` — verified in
  `node_modules/payload/dist/auth/defaultAccess.js` to be `Boolean(user)`,
  i.e. writes already require an authenticated Payload user.
- No `slug` field exists yet.
- `collections/Media.ts`: `upload: true`, no storage adapter → local disk.
  Verified this is already a live problem: `media/coffee-bag-front.png` and
  `media/drip-box-angle.png` are committed into git (`git ls-files media/`).
  Local disk does not persist reliably on Vercel and files should not be in
  version control.
- No test runner installed (no Playwright/Jest/Vitest).
- `next.config.ts` has no `images.remotePatterns` and does not enable
  `cacheComponents` (Next 16's new opt-in caching model is currently off,
  i.e. the app is on the previous/default caching model).
- Vercel project already linked (`.vercel/project.json`); no `vercel.ts` yet.

## 3. Brand

Real assets supplied (not placeholder): **TWOGATHER** — dark-brown
(`#371E0F`) wordmark, rising-sun mark, warm cream packaging, tagline "Good
coffee brings us together." Tracked small-caps sans for metadata labels,
serif italic for blend names. Real product copy already exists on the
packaging: origin "Tulio Mambrini in Brasil," tasting notes "Chocolate
Truffle, Dark Cherry," process "Natural." Two real product photos already
exist (pack shot, box/angle shot).

Design direction: cream background, deep-brown text/accents matching the
real palette, generous whitespace, serif-italic for product names,
tracked-caps for origin/process/tasting-note labels, thin hairline dividers.
Brand tokens (colors, name string, logo) centralized in one place (e.g. a
`lib/brand.ts` / CSS custom properties) rather than hard-coded per
component — good practice regardless of how "final" the brand is.

## 4. Information architecture

```
/
- header: wordmark + understated nav (Shop, About-ish statement — no
  multi-page nav needed for this catalogue size)
- hero: brand statement, tagline
- product grid: name, price, thumbnail, sold-out state if applicable
- short value proposition: what a drip bag is / why TWOGATHER
- footer: wordmark mark, minimal links

/products/[slug]
- product imagery
- name (serif italic)
- origin, tasting notes, process, roast level (tracked-caps labels)
- price (formatted from priceInCents)
- description
- availability (in stock / sold out)
- disabled/placeholder "Buy Now" button (Stripe lands in the next phase)
- invalid slug -> not-found (404)

/admin
- Payload admin, unchanged, already protected by Payload's own auth
```

## 5. Product schema changes

Add to `collections/Products.ts`:

- `slug` — text, `required`, `unique`, indexed. Auto-derived from `name` via
  a `beforeValidate`/`beforeChange` hook, editable by the admin. Needed
  because no slug field exists today and `/products/[slug]` depends on it.
- `origin` — text.
- `tastingNotes` — text (free text, e.g. "Chocolate Truffle, Dark Cherry").
  Not an array/tags field — YAGNI for this catalogue size; can become one
  later if filtering is ever needed.
- `process` — select (`Washed`, `Natural`, `Honey`, `Other`). Enum-like
  domain, keeps admin data consistent.
- `roastLevel` — select (`Light`, `Medium`, `Dark`). Approved as a
  nice-to-have; not present on current packaging but expected by specialty
  coffee shoppers.

Change:

- `price` (number, dollars) → **`priceInCents`** (integer). Approved
  migration, done now while there is little/no real product data, to avoid
  float-precision issues and to match what Stripe will expect in the next
  phase. Formatting on the storefront uses `Intl.NumberFormat` off the
  integer cents value.

Not adding: `featured` (no IA use case yet) and Payload drafts/versions
(no unpublished-state requirement exists today — if added later, storefront
queries must filter `_status: { equals: 'published' }` and access control
must be re-checked at that time).

## 6. Data-fetching architecture

- Payload **Local API**, called directly from Server Components. Always
  pass `overrideAccess: false` explicitly. Verified in Payload's source and
  the project's local Payload skill docs that Local API **defaults
  `overrideAccess` to `true`** (bypasses access control silently) — passing
  `false` keeps the storefront governed by the collection's real access
  rules as they evolve, even though `read` is public today.
- No fetch-based caching, no Cache Components/PPR adoption. Plain dynamic
  rendering — correct and simplest for a small catalogue, and avoids
  "stale cache masks a broken CMS connection," which the acceptance
  criteria explicitly rule out.
- On-demand freshness: a Payload `afterChange`/`afterDelete` hook on
  `Products` calls `revalidatePath('/')` and `revalidatePath('/products/[slug]', 'page')`
  so edits in the admin appear immediately, without a redeploy and without
  waiting on a timer.
- Rejected alternatives: full Cache Components (`"use cache"` + `cacheTag`)
  — real complexity (Suspense boundaries everywhere, new mental model) with
  no payoff at this catalogue size; Payload REST API instead of Local API —
  adds a pointless network hop within the same process.

## 7. Media storage

Switch `collections/Media.ts` to the **Vercel Blob** adapter
(`@payloadcms/storage-vercel-blob`, confirmed to exist at v3.89.0, matching
the installed Payload version). First-party Vercel product, not a
marketplace add-on — simplest path, and fixes the local-disk/git-committed
uploads problem found during exploration. Requires:

- Provisioning a Blob store (`vercel blob` / dashboard) — implementation
  prerequisite, not done during this design phase.
- `next.config.ts` `images.remotePatterns` updated to allow the Blob
  hostname once URLs become absolute/off-origin.

Rejected: Supabase Storage — no dedicated Payload adapter exists; would
require routing through the generic S3-compatible adapter for no added
benefit, since Payload already talks to Postgres via a raw driver rather
than the Supabase SDK (no "one vendor" simplicity is actually gained).

## 8. Security findings

**Blocking — must verify/resolve before real data is deployed:**

1. Payload's Postgres tables likely live in Supabase's `public` schema,
   which Supabase's Data API (PostgREST) exposes by default to
   `anon`/`authenticated` roles via default grants — independent of
   Payload's own access control. If confirmed, the raw tables (including
   `users`, which holds password hashes) could be read/written directly
   through the Supabase Data API using the public anon key, completely
   bypassing Payload. **Action**: verify in the Supabase dashboard
   (Database → Roles, or grants on `public.users`) before shipping real
   data. Fix is a one-line config change: set `schemaName: 'payload'` on
   the `postgresAdapter` call (confirmed this option exists in
   `@payloadcms/db-postgres`'s types) so Payload's tables never land in a
   schema the Data API exposes.
2. Local-disk media uploads committed into git — resolved by the Vercel
   Blob adapter switch (Section 7).

**Important:**

3. Local API's `overrideAccess` defaults to `true` — mitigated by always
   passing `overrideAccess: false` in storefront data-fetching code
   (Section 6).
4. `price` as a float dollar amount — resolved by the `priceInCents`
   migration (Section 5).
5. Missing `next.config.ts` `images.remotePatterns` — resolved alongside
   the Blob adapter switch.

**Nice-to-have:** dormant Supabase Auth tutorial pages under
`app/(app)/auth/*` — not a vulnerability, just unused surface area; left
untouched per surgical-changes practice, noted for a future cleanup
decision.

No draft/unpublished-state exposure risk exists today (Section 5) since no
drafts/versions config is present.

This analysis was done directly against the actual config/source (Payload's
`defaultAccess.js`, the Local API docs, `@payloadcms/db-postgres` types)
rather than via separate scanner subagents, since there is no new
implementation yet to review from four angles. A multi-perspective
(Next.js/Supabase/Payload/Vercel) review against the real diff is
recommended once this phase is implemented.

## 9. Testing plan (Playwright)

To be added as a new dev dependency (none installed today).

**Public storefront**: homepage loads; product grid renders CMS products;
name/price/image appear; product detail page opens; unknown slug → 404.

**CMS integration**: a Payload product appears on the storefront; an edited
field is reflected on refresh (exercises the `revalidatePath` hook); no
hard-coded fallback masks a broken CMS connection.

**Availability**: in-stock product shows normal state; sold-out product
shows sold-out state; Buy CTA disabled/hidden when sold out.

**Responsive**: mobile and desktop viewports.

**Accessibility smoke checks**: heading hierarchy, accessible names on
buttons/links, meaningful image alt text, reasonable keyboard navigation,
no obvious contrast issues.

Locators: prefer `getByRole`/`getByText` over CSS selectors. Tests isolated
and deterministic; no attempt to fully test Stripe/Payload/Supabase as
third-party systems.

## 10. Acceptance criteria

**CMS-backed storefront**: homepage displays products from Payload; no
hard-coded product data; editing a product in Payload changes storefront
content without a code change or redeploy; deleting/unpublishing a product
removes it from the storefront.

**Product page**: `/products/[slug]` works; invalid slug fails gracefully
(404); product image renders; price is formatted correctly from
`priceInCents`.

**Security**: anonymous users can read only public storefront/product data;
anonymous users cannot create/update/delete products; no DB password,
Payload secret, Stripe secret, or service-role key present in the client
bundle; `/admin` remains protected; the Section 8 blocking item is verified
resolved.

**Quality**: no TypeScript errors; production build succeeds; Playwright
storefront suite passes; mobile layout works; basic accessibility checks
pass.

## 11. Blind spots addressed

- Persistent media storage on Vercel → Vercel Blob adapter (Section 7).
- Caching/stale product data → no fetch caching, on-demand revalidation
  (Section 6).
- CMS draft vs published state → not applicable today; noted for if drafts
  are added later (Section 5).
- Deleted products / missing images → `revalidatePath` on `afterDelete`;
  product page 404s on missing/invalid slug.
- Decimal/currency representation → `priceInCents` migration (Section 5).
- Product slug collisions → `unique: true` on the `slug` field.
- Server-only credential exposure → verified none of `DATABASE_URL`,
  `PAYLOAD_SECRET`, or the future Blob token carry a `NEXT_PUBLIC_` prefix
  or are imported into any client component.
- Stripe compatibility → server-side price lookup by product ID/slug (never
  trusting a browser-supplied price) is the only pattern the data layer
  will support, so the next phase's Buy Now / Checkout Session creation
  slots in without rearchitecting.

## 12. Implementation steps (order)

1. Update `collections/Products.ts`: add `slug` (+ auto-slug hook),
   `origin`, `tastingNotes`, `process`, `roastLevel`; migrate `price` →
   `priceInCents`.
2. Provision Vercel Blob, add `@payloadcms/storage-vercel-blob`, wire it
   into `collections/Media.ts` and `payload.config.ts`; update
   `next.config.ts` `images.remotePatterns`.
3. Verify the Section 8 blocking Supabase Data API exposure item; apply
   `schemaName: 'payload'` on the postgres adapter if confirmed necessary.
4. Add `lib/products.ts` (or similar) with Local API data-fetch helpers
   (`overrideAccess: false`), used by Server Components only.
5. Add the `afterChange`/`afterDelete` revalidation hook to `Products`.
6. Build `app/(app)/page.tsx` (replace starter homepage) and
   `app/(app)/products/[slug]/page.tsx` + `not-found.tsx`, plus supporting
   presentational components (product card, product grid, price display).
7. Centralize brand tokens (colors, wordmark, name) in one location.
8. Install Playwright, write the Section 9 test suite.
9. Run typecheck, `next build`, and the Playwright suite; fix issues.

## 13. Files expected to be created or modified

- Modify: `collections/Products.ts`, `collections/Media.ts`,
  `payload.config.ts`, `next.config.ts`, `app/(app)/page.tsx`,
  `app/(app)/globals.css` (brand tokens), `tailwind.config.ts` (brand
  colors), `package.json` (new deps: `@payloadcms/storage-vercel-blob`,
  `@vercel/blob`, `@playwright/test`).
- Create: `app/(app)/products/[slug]/page.tsx`,
  `app/(app)/products/[slug]/not-found.tsx`, `lib/products.ts`,
  `lib/brand.ts` (or CSS-only equivalent), product-related components
  under `components/` (e.g. `product-card.tsx`, `product-grid.tsx`),
  `playwright.config.ts`, `tests/storefront.spec.ts` (or similar).
- Untouched: `app/(app)/auth/*`, `app/(payload)/*`, `collections/Users.ts`,
  `lib/supabase/*` (out of scope for this phase).
