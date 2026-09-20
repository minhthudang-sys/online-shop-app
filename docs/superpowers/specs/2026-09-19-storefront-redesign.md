# Storefront Redesign (Bennett Tea–inspired layout, TWOGATHER brand)

Status: draft for review
Date: 2026-09-19
Builds on: Phase 2 storefront (merged to `master`, `f9e09c7`)
Precedes: Phase 3 Stripe Checkout (`2026-09-19-stripe-checkout-design.md`,
not yet implemented)

## 1. Goal

Rebuild the storefront's look and page structure after the layout system of
https://bennett-tea.com (landing, tea store, about) while keeping the existing
TWOGATHER design system: **no colour changes**, brand ink and cream only.

Copy Bennett's *structure and interaction patterns*. Do not copy its copy,
imagery, fonts, logo or colours.

## 2. Reference analysis (Bennett Tea, desktop only)

Captured 2026-09-19 at ~1456px. Mobile was **not** inspected.

| Page | Structure |
|---|---|
| Landing | One 100vh screen, no scroll. Fixed outlined-box nav, oversized boxed headline, a tag box overlapping the headline box, two offset blurb boxes, one filled CTA. |
| Tea store | fullpage.js snap-scroll, one full-screen section per product. 50/50 split: colour-block composition + product image left; outlined boxes right (category tag, name, description, three stat boxes, weight) and a footer bar with price and add-to-cart. URL hash updates per section (`#slug`). Dot navigator on the left. |
| About | Fixed left half (solid colour, "About us"), right half scrolls: sticky headings, outlined value boxes, vision box, photo. |

Patterns adopted: outlined touching/overlapping boxes, split screen,
full-screen product panels, dot navigator, inverted nav over dark panels, filled
CTA as the only solid element, footer price bar.

Patterns dropped: custom cursor, slot-machine price digit roll (a11y cost, no
value), page-load overlay (optional, out of scope), fullpage.js itself
(commercial licence), scroll snapping and per-scroll URL hash sync (see the
amendment in section 7.3).

## 3. Current state (as found on `master`)

- Brand colours are defined **twice**. Tailwind `brand.ink: #371E0F` and
  `brand.cream: #F7F2EA` in `tailwind.config.ts` are exact and are what
  `bg-brand-cream` / `text-brand-ink` use. `--brand-ink` / `--brand-cream` in
  `globals.css` are HSL approximations and are **unused**.
- Fonts: only Geist Sans is loaded. `font-serif` (used for product names)
  falls back to a system serif. No serif face is actually loaded.
- Pages: `app/(app)/page.tsx` (hero + product grid + drip-bag blurb + footer),
  `products/[slug]/page.tsx` + `not-found.tsx`. No `/shop`, no `/about`, no
  shared header, no nav.
- Components: `product-card.tsx`, `product-grid.tsx`, `ui/*` (shadcn).
- `proxy.ts` matcher exempts `admin`, `api`, `products`, static assets.
  `updateSession` additionally exempts `/`. Any other path (`/shop`,
  `/about`) is redirected to `/auth/login` for anonymous users.
- Tests (Playwright): `homepage`, `product-detail`, `responsive`,
  `accessibility`, `smoke`. Homepage/responsive/accessibility tests assert the
  product grid and product links **on `/`**.
- Product fields available: `name`, `slug`, `priceInCents`, `description`,
  `image`, `origin`, `tastingNotes`, `process`, `roastLevel`, `inStock`.
- Buy Now is a permanently `disabled` button on the product page (Phase 3
  wires it).

## 4. Design decisions (settled)

1. **Palette: ink and cream only.** Variety comes from alternating cream and
   inverted-ink panels and from ink tints (opacity steps) for blocks behind
   product images. No new colours, no per-product accent field, no `chart-*`
   tokens.
2. **Type: oversized serif italic** for headlines and product names, tracked
   caps for box labels and nav, sans (Geist) for body.
3. **Routes: both.** New `/shop` full-screen-panel page listing every product, and
   `/products/[slug]` retained as the canonical, indexable, testable page.
   Both render the same `ProductPanel` component.
4. **Landing: single screen, no product grid.** CTA to `/shop`.

## 5. Design tokens

### 5.1 Colour

| Role | Token | Notes |
|---|---|---|
| Base surface | `brand-cream` | |
| Text and outlines | `brand-ink` | Outlines `border-brand-ink` (full) or `/50` for secondary boxes. |
| Inverted panel | `bg-brand-ink text-brand-cream` | Border on inverted panels is `border-brand-cream`. |
| Tint blocks behind images | `brand-ink` at `/90`, `/60`, `/15` | Fixed opacity steps only. |
| Filled CTA | `bg-brand-ink text-brand-cream`; hover inverts (cream fill, ink text, ink border) | Only filled control on a screen. |
| Sold-out | Cream fill, ink border, "Sold out" label, `aria-disabled`/`disabled` | **Not** `opacity-40`: contrast must stay readable. |

**Single source of truth:** remove the unused `--brand-ink` / `--brand-cream`
CSS variables from `globals.css`; Tailwind's hex values stay the definition.
(Removing them is a change this redesign owns because it introduces the
"tokens live in one place" rule; no consumer exists.)

Brand pages keep forcing `bg-brand-cream` regardless of theme (existing
behaviour). Dark mode is out of scope.

### 5.2 Typography

- Serif: **Fraunces** (confirmed by the owner), loaded through `next/font`
  with normal and italic styles, exposed as `--font-serif` and wired to
  Tailwind `font-serif`. Loaded on this branch before the rest of the
  redesign.
- Headlines: serif italic, `clamp()`-based fluid size (landing headline up to
  roughly 9rem on desktop).
- Labels/nav/tags: Geist, `uppercase tracking-widest text-xs`.
- Body: Geist regular.

### 5.3 Box utility

A small `.box` treatment (Tailwind component class or `Box` component):
`border border-brand-ink rounded-none`, with variants for the inverted scheme.
Overrides shadcn's `--radius` only where used; shadcn components elsewhere
are untouched.

## 6. Pages

### 6.1 Shared header (`SiteHeader`)

Fixed, three zones like Bennett: outlined-box nav left (**Shop**, **About**),
centred wordmark (`/logo.svg` as a link home, accessible name "TWOGATHER"),
right zone empty (no cart exists; Bennett's Contact link is omitted because no
contact page exists). Active route's box fills solid. The header sits on its
own solid cream bar with an ink hairline underneath, so it never has to
change colour over panels. (Amended: Bennett flips its nav colour over dark
panels and its centred logo straddles two backgrounds; a solid bar avoids
contrast failures and needs no scroll-tracking.) On mobile the nav collapses
into a `<details>` menu (no JavaScript).

### 6.2 `/` Landing

- 100dvh, no scroll on desktop.
- Boxed headline (`<h1>`): "Good coffee brings us together." (existing
  tagline).
- Tag box overlapping the top edge of the headline box: "Specialty Coffee" (owner-specified).
- Two offset blurb boxes beneath, using the existing "What is a drip bag?"
  copy split into two: "Each single-serve drip bag hangs straight over your
  cup and filters slowly." / "A full pour-over without the equipment —
  specialty coffee, brewed anywhere." No new claims.
- CTA: **Shop drip bags** → `/shop`.
- The old product grid, value-proposition section and footer are removed from
  `/`. `product-grid.tsx` / `product-card.tsx` are deleted if nothing else
  imports them after the redesign.
- Stays `force-dynamic` only if it still reads CMS data; a static landing
  needs no Payload read.

### 6.3 `/shop` page

- One `ProductPanel` per product from `getProducts()`, each `id={slug}`.
- Plain document scroll, no scroll snapping: `scroll-snap-type: y proximity` on
  full-screen panels snapped every wheel tick back to the top (see 7.3).
- Panels are `min-h-dvh`; the scheme alternates by index (even: cream text
  panel right / ink-tint composition left; odd: inverted).
- Dot navigator (fixed, left): one link per product, `href="#slug"`,
  `aria-label` = product name, `aria-current="true"` for the active panel.
- Hash sync: `ProductDots` mirrors the centred panel into the URL as `#slug`
  with `history.replaceState` (never at scroll position 0, and never once a
  link to another page is clicked or a form is submitted, see 7.3). The dot
  links are native `href="#slug"` anchors and `/shop#slug` deep links scroll
  natively.
- Empty catalogue: the existing "No products are available right now" message
  in a single box.
- Page has one visually-hidden `<h1>` ("Shop"); panel names are `<h2>`.
- Must be public: `/shop` added to the `proxy.ts` matcher exemptions.

### 6.4 `/products/[slug]`

Renders one `ProductPanel` full-screen (`<h1>` = product name) with the header
and a "Back to shop" link. Behaviour preserved: 404 + "couldn't find that
coffee" for unknown slugs, sold-out state, disabled Buy control.

### 6.5 `/about`

- Fixed left half, inverted (`bg-brand-ink`), "About us" oversized serif italic
  plus a one-sentence statement.
- Right half scrolls on cream: sticky section headings, outlined boxes.
- **Copy is placeholder, by the owner's instruction.** The implementation
  writes plausible filler and keeps it in one file (`lib/about-content.ts`)
  with a header comment marking it as placeholder to be replaced by the
  owner. Placeholder copy must not state verifiable facts (founding year,
  awards, certifications, sourcing claims, named people); it may only reuse
  what the brand already says (tagline, drip-bag description, packaging
  origin/tasting-note style). Content is static, not CMS managed: the owner
  manages *products* via Payload (`CLAUDE.md`), and there is no requirement
  for editable about content.
- Public: `/about` added to the proxy exemptions.
- Mobile: halves stack; left panel becomes a top banner.

## 7. Components

### 7.1 `ProductPanel` (shared by `/shop` and `/products/[slug]`)

Props: `product: Product`, `index`, `as: 'h1' | 'h2'`. The buy control is a
separate `BuyButton` component rendered by the panel (no slot prop: there is
one buy control, so one place to change).

Left half: ink-tint block composition (2–3 rectangles at fixed opacity steps,
layout picked from a small set by `index % n`) with the product image
(`next/image`, `object-contain`) on top. Right half (boxes):

1. Tag box: `process` label (e.g. "Natural"), omitted if unset.
2. Name box: serif italic name.
3. Description box.
4. Stat boxes: **Origin**, **Process**, **Roast**, **Tasting notes**. Each is
   rendered only if the field is set (all four are optional in the schema).
5. Footer bar: price (`formatPrice(priceInCents)`) left, buy control right.

Buy control contract: a button with accessible name **"Buy Now"** when in
stock and **"Sold out"** when not, `disabled` until Phase 3. Phase 3 replaces
the button with a `<form action={buyNow}>` inside the same footer slot. The
existing tests' role/name queries must keep matching.

### 7.2 Panel scheme

Panel scheme (`cream` | `ink`) alternates by index and is applied with
classes on the panel (no scroll-driven state). `cream`: left half an ink-tint
composition, right half cream with ink text. `ink`: left half cream with a
lighter tint composition, right half ink with cream text. Box borders use
`border-current`, so they follow the half's text colour. The image shadow is
ink at 35% opacity (not black), staying inside the two-colour palette.

### 7.3 Other

`SiteHeader`, `Box`, `BuyButton`, and `ProductDots` (dot navigator with
active-dot tracking). `ProductDots` is the only client component on the
redesigned pages.

**Amendment (post-implementation):** scroll snapping and global
`scroll-behavior: smooth` were removed (proximity snap on 100dvh panels made
wheel scrolling unusable). The product `Process` value is shown once, in the
tag box, not repeated as a stat.

The on-scroll hash sync was removed and then restored so the product slug shows
in the production URL. It writes with `history.replaceState(history.state, ...)`
and stops as soon as the visitor is leaving: a late write overwrote pending link
navigations, and during Buy Now's Server Action it could swallow the redirect to
Stripe (Next patches `replaceState`). The Playwright tests cover both.

## 8. Motion, mobile, accessibility

- **Motion:** box reveal on panel entry (opacity + 8px translate, ~250ms),
  filled-CTA hover inversion, nav box fill. All wrapped in
  `prefers-reduced-motion: no-preference`; with reduced motion, no
  reveal, instant states.
- **Mobile (designed here, not copied):** below `md`, panels stack (image on
  top, boxes below), header collapses to a menu button,
  hash links still work. Bennett's mobile behaviour was not inspected.
- **Accessibility:** minimum 12px text for nav/labels (Bennett uses ~11.5px,
  not copied); visible focus rings on all boxes/links (`ring` token);
  every dot link and image has an accessible name; keyboard users can reach
  every panel; ink on cream contrast is well above AA.
  Run the `web-design-guidelines` review before merge.

## 9. Routing / proxy changes

- `proxy.ts` matcher: add `shop` and `about` to the exempt alternation.
  Update the explanatory comment.
- Phase 3 will additionally exempt `checkout` (unchanged by this spec).
- `next.config.ts`: no change.

## 10. Tests (Playwright)

Update, don't just delete:

- `homepage.spec.ts`: split. Landing test asserts the h1, the CTA link to
  `/shop`, and that no product grid is required. The two grid tests
  ("shows products from Payload", "sold-out state") move to `/shop`.
- `responsive.spec.ts`: landing usable on mobile **and** `/shop` shows the
  known product on mobile.
- `accessibility.spec.ts`: single `<h1>` on `/`, `/shop`, `/about`; accessible
  names on links/images across all three; keyboard reach from `/shop` panel
  link to `/products/<slug>` and dot-nav `#slug` focus/scroll.
- `product-detail.spec.ts`: unchanged assertions must still pass (CMS data,
  disabled "Buy Now", 404, sold-out).
- New: `/shop#<slug>` deep link scrolls the matching panel into view; `/about` and `/shop` are reachable while logged
  out (proxy exemption).

## 11. Interaction with Phase 3

**Amended:** Phase 3 is already being implemented (branch `checkout-phase3`,
orders collection committed, webhook in progress, Buy Now action not yet
written), so the earlier "redesign first" recommendation no longer holds. The
redesign is split into two stages:

- **Stage 1 (independent of Phase 3):** header, landing, `/shop`, `/about`,
  `ProductPanel`, proxy exemptions for `shop` and `about`, tests. Does **not**
  touch `products/[slug]/page.tsx`, `not-found.tsx`, `tests/product-detail.spec.ts`,
  `lib/format.ts`, `lib/products.ts`, `checkout/*` or `playwright.config.ts`,
  which are Phase 3's files. Until Stage 2, `BuyButton` renders the same
  disabled placeholder that `master` has.
- **Stage 2 (after Phase 3 is merged to `master` and this branch is rebased):**
  move `/products/[slug]` onto `ProductPanel`, make `BuyButton` the real
  `<form action={buyNow}>` (Phase 3's form moved verbatim), restyle the neutral
  success page, update `product-detail.spec.ts` (Buy Now enabled).

Phase 3's rules are unaffected: the server owns the price (the only thing the
form sends is `productId`), and orders exist only after a verified webhook.
Nothing in the redesign reads or trusts a client-supplied price, and the
success page keeps its neutral copy ("confirming your payment"; never
"confirmed"/"paid").

## 12. Out of scope

Cart, contact page, custom cursor, price digit-roll, page-load overlay, dark
mode, per-product accent colours, editable About content, new product fields,
any change to `Products` schema.

## 13. Open questions

All four earlier questions are resolved:

1. **Serif face:** Fraunces, confirmed and loaded (section 5.2).
2. **About copy:** placeholder for now (section 6.5); owner replaces later.
3. **Product images:** owner confirms the uploads are transparent cut-outs,
   so `ProductPanel` places the image directly on the tint composition. Not
   independently verified by the implementer; if an opaque image appears,
   the panel still works (it just shows its background).
4. **Landing tag text:** "Specialty Coffee".

Remaining: replace the About placeholder copy before launch.

## 14. Acceptance criteria

- No colour other than `brand-ink`, `brand-cream` and opacity steps of ink is
  introduced; `git diff` shows no new colour tokens.
- `/` is a single non-scrolling screen on desktop with an h1 and a CTA to
  `/shop`.
- `/shop` renders every CMS product as a panel, deep links (`/shop#slug`)
  work, and no product data is hard-coded.
- `/products/[slug]` keeps 404, sold-out and disabled-Buy behaviour.
- `/about`, `/shop`, `/` are reachable without logging in.
- Reduced-motion users get no reveal animation.
- Mobile layout works at iPhone 13 width for all four pages.
- Playwright suite passes (updated as in section 10); TypeScript and
  `next build` clean; `web-design-guidelines` review has no unresolved
  high-severity findings.

## 15. Files expected

- Create: `components/site-header.tsx`, `components/product-panel.tsx`,
  `components/product-dots.tsx`, `components/buy-button.tsx`,
  `components/box.tsx`, `app/(app)/shop/page.tsx`,
  `app/(app)/about/page.tsx`, `lib/about-content.ts`.
- Modify: `app/(app)/page.tsx`, `app/(app)/products/[slug]/page.tsx`,
  `app/(app)/products/[slug]/not-found.tsx` (header/scheme),
  `app/(app)/layout.tsx` (serif font), `app/(app)/globals.css` (remove unused
  vars; box/motion utilities), `tailwind.config.ts` (font-serif),
  `proxy.ts`, `tests/*` (section 10).
- Delete if orphaned: `components/product-card.tsx`,
  `components/product-grid.tsx`.
- Untouched: `collections/*`, `app/(payload)/*`, `lib/supabase/*`,
  `lib/products.ts`, `lib/format.ts`.
