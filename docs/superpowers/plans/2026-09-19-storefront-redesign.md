# Storefront Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the storefront's layout after Bennett Tea (single-screen landing, snap-scroll `/shop`, split-screen `/about`, outlined-box UI) using only the existing TWOGATHER ink and cream colours.

**Architecture:** Server-rendered pages built from a few small components (`SiteHeader`, `Box`, `ProductPanel`, `BuyButton`) plus one client component (`ProductDots`: dot navigator and URL-hash sync). Snap scrolling and reveal animation are pure CSS. `ProductPanel` is shared by `/shop` and (in Stage 2) `/products/[slug]`.

**Tech Stack:** Next.js 16.3.4 App Router, Tailwind 3.4 (`min-h-dvh`, `:has()` via plain CSS), `next/font` (Fraunces, already loaded), Payload Local API through the existing `lib/products.ts`, Playwright (only test runner).

**Spec:** `docs/superpowers/specs/2026-09-19-storefront-redesign.md` (read it first; this plan implements it).

## Coordination with Phase 3 (READ FIRST)

Phase 3 (Stripe Checkout) is **already being implemented** on branch `checkout-phase3`, checked out in the worktree `.worktrees/storefront-phase2` (orders collection committed; webhook in progress; Buy Now action not started). Another Claude session may be working there. Rules for this plan:

- **Never edit, stage, stash, or run commands that write inside `.worktrees/storefront-phase2`.** Read-only inspection only.
- The plan is split into **Stage 1** (Tasks 0-5, independent of Phase 3) and **Stage 2** (Task 6, blocked until Phase 3 is merged to `master`).
- Files owned by Phase 3, which Stage 1 must **not** touch: `app/(app)/products/[slug]/page.tsx`, `app/(app)/products/[slug]/not-found.tsx`, `app/(app)/products/[slug]/actions.ts`, `app/(app)/checkout/*`, `tests/product-detail.spec.ts`, `lib/format.ts`, `lib/products.ts`, `playwright.config.ts`, `payload.config.ts`, `collections/*`, `package.json`.
- **Expected merge conflicts when this branch is rebased after Phase 3 merges** (resolve by keeping both sides):
  - `proxy.ts` matcher line and its comment block: Phase 3 adds `checkout`; this plan adds `shop|about`. Final alternation: `admin|api|products|checkout|shop|about`.
  - Nothing else: Stage 1 deliberately avoids the other Phase 3 files.
- **Phase 3's non-negotiable rules stay true here:** the server owns the price (the Buy form sends only `productId`; nothing in this redesign sends a price), and the success page never claims an order is confirmed or paid.
- **Shared database.** Dev and tests share one Supabase database. This plan makes **no database or schema change**. Tests only read products.

## Global Constraints

- **Colours:** only `brand-ink` (`#371E0F`), `brand-cream` (`#F7F2EA`) and opacity steps of them. The one allowed non-token colour value is the image shadow `rgba(55,30,15,0.35)` (ink at 35%). No new colour tokens, no `chart-*`, no per-product accent.
- **Next.js 16 differs from older versions.** Docs are in `node_modules/next/dist/docs/`. The file is `proxy.ts` (not `middleware.ts`).
- **Storefront reads keep `overrideAccess: false`** (Phase 2 rule), via `lib/products.ts` only.
- **Only Playwright** is the test runner. Do not add Jest/Vitest.
- **Never `git add -A` or `git add .`.** Add files by explicit path.
- **Never print secret values** (`.env.local` exists; do not `cat` it).
- **Placeholder About copy must not state verifiable facts** (founding year, awards, certifications, sourcing claims, named people).
- **Commit trailers.** End every commit message with these two lines:
  ```
  Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_01VF6tzhJnyRhmV8MCivpm5f
  ```
- Test data assumed present in the shared DB (same as existing tests): "House Blend — Drip Coffee" (slug `house-blend--drip-coffee`, `$14.90`, in stock) and "Testing Sold Out Product" (slug `testing-sold-out-product`, sold out).

## Verified facts this plan relies on

- `master` (`f9e09c7`) contains the merged Phase 2 storefront. Brand colours live in `tailwind.config.ts` as exact hex (`brand.ink`, `brand.cream`). `--brand-ink`/`--brand-cream` in `globals.css` are unused duplicates.
- `proxy.ts` matcher currently exempts `_next/static|_next/image|favicon.ico|admin|api|products` and image extensions; `lib/supabase/proxy.ts` exempts `/` itself. Anything else (`/shop`, `/about`) redirects anonymous users to `/auth/login`.
- Old `components/product-grid.tsx` is imported only by `app/(app)/page.tsx`; `components/product-card.tsx` only by the grid. `components/hero.tsx` is starter code, unused: leave it.
- `playwright.config.ts`: `baseURL http://localhost:3000`, `webServer: npm run dev` with `reuseExistingServer: true`, projects `chromium` (Desktop Chrome, 1280x720) and `mobile` (iPhone 13). **Hazard:** if any other checkout's dev server is on port 3000, tests silently run against *that* code. Task 0 guards against this.
- `node_modules` in this checkout is stale (missing `@playwright/test` and `@payloadcms/storage-vercel-blob`); `npm install` is needed.
- Fraunces is already loaded as `--font-serif` and wired to `font-serif` (commit it in Task 0).

## File Structure

| File | Responsibility |
|---|---|
| `app/(app)/globals.css` (modify) | Remove unused `--brand-*` vars; snap, smooth-scroll and box-reveal CSS |
| `components/box.tsx` (create) | Outlined square box primitive |
| `components/site-header.tsx` (create) | Fixed cream bar: nav boxes, centred wordmark, `<details>` mobile menu |
| `lib/product-labels.ts` (create) | `PROCESS_LABELS`, `ROAST_LEVEL_LABELS` (shared by the panel) |
| `components/buy-button.tsx` (create) | Buy control (disabled placeholder in Stage 1; Phase 3 form in Stage 2) |
| `components/product-panel.tsx` (create) | One full-screen product split panel |
| `components/product-dots.tsx` (create, client) | Dot navigator + URL-hash sync |
| `app/(app)/page.tsx` (modify) | Single-screen landing |
| `app/(app)/shop/page.tsx` (create) | Snap-scroll product panels |
| `app/(app)/about/page.tsx` (create), `lib/about-content.ts` (create) | Split-screen About with placeholder copy |
| `proxy.ts` (modify) | Exempt `shop` and `about` |
| `components/product-grid.tsx`, `components/product-card.tsx` (delete) | Orphaned by the new landing |
| `tests/*.spec.ts` (modify/create) | Landing, shop, about, accessibility, responsive, public routes |

---

### Task 0: Preflight, baseline and housekeeping commits

**Files:** none created; commits the already-made spec, font and skills changes.

- [ ] **Step 1: Confirm branch and working tree**

Run: `git branch --show-current && git status --short`
Expected: `storefront-redesign`; modified `.gitignore`, `app/(app)/layout.tsx`, `skills-lock.json`, `tailwind.config.ts`; untracked `.claude/skills/web-design-guidelines/`, the redesign spec, this plan.

- [ ] **Step 2: Guard port 3000 (silent wrong-code hazard)**

Run: `lsof -nP -iTCP:3000 -sTCP:LISTEN`
Expected: no output. If a process is listening, find its directory with `lsof -a -p <PID> -d cwd -Fn`. If it is **not** this checkout (`/Users/minhthudang/vibecoding/scratch/online-shop-app`), STOP and ask the user to stop it. Do not kill it: it may belong to the Phase 3 session.

- [ ] **Step 3: Install dependencies (node_modules only)**

Run: `npm install`
Expected: succeeds. Then `git status --short package.json package-lock.json` must show **no changes**; if the lockfile changed, `git checkout package-lock.json` and note it.
Run: `npx playwright install chromium` (no-op if present).
Run: `npx tailwindcss --help | head -2` and confirm version >= 3.4 (needed for `min-h-dvh`).

- [ ] **Step 4: Baseline**

Run: `npx tsc --noEmit` → Expected: clean.
Run: `npx playwright test --project=chromium`
Expected: existing suite passes on this checkout. Record any failures as pre-existing (do not fix them here). If products are missing from the shared DB, stop and ask the user.

- [ ] **Step 5: Commit housekeeping, one commit per concern (explicit paths)**

Review `git diff .gitignore` first and commit it only if it is the intended change. Then:

```bash
git add .claude/skills/web-design-guidelines skills-lock.json
git commit -m "chore: add web-design-guidelines skill" -m "Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01VF6tzhJnyRhmV8MCivpm5f"

git add docs/superpowers/specs/2026-09-19-storefront-redesign.md docs/superpowers/plans/2026-09-19-storefront-redesign.md
git commit -m "docs: add storefront redesign spec and plan" -m "Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01VF6tzhJnyRhmV8MCivpm5f"

git add "app/(app)/layout.tsx" tailwind.config.ts
git commit -m "feat: load Fraunces as the serif font" -m "Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01VF6tzhJnyRhmV8MCivpm5f"
```

---

### Task 1: Foundation: tokens, primitives, header, proxy exemptions

**Files:**
- Create: `components/box.tsx`, `components/site-header.tsx`, `tests/public-routes.spec.ts`
- Modify: `app/(app)/globals.css`, `proxy.ts`

**Interfaces:**
- Produces: `Box({ className, ...divProps })`; `SiteHeader({ active?: "shop" | "about" })`; CSS classes `box-reveal`; snap behaviour keyed on `[data-snap-root]`.

- [ ] **Step 1: Write the failing public-routes test**

Create `tests/public-routes.spec.ts`:

```ts
import { test, expect } from '@playwright/test'

// Anonymous visitors must not be bounced to the Supabase login page.
for (const path of ['/shop', '/about']) {
  test(`${path} is reachable while logged out`, async ({ page }) => {
    await page.goto(path)
    expect(new URL(page.url()).pathname).toBe(path)
  })
}
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx playwright test tests/public-routes.spec.ts --project=chromium`
Expected: FAIL (redirected to `/auth/login`).

- [ ] **Step 3: Exempt `shop` and `about` in `proxy.ts`**

Add below the `products` comment line:

```ts
     * - shop, about (public storefront pages — no auth required)
```

and change the matcher to:

```ts
    "/((?!_next/static|_next/image|favicon.ico|admin|api|products|shop|about|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
```

- [ ] **Step 4: Update `globals.css`**

Delete the two unused lines `--brand-ink: 24 45% 15%;` and `--brand-cream: 40 33% 95%;` (Tailwind's hex is the single source of truth). Append after the last `@layer` block:

```css
/* Snap scrolling for /shop: pure CSS, desktop only, off for reduced motion. */
@media (min-width: 768px) and (prefers-reduced-motion: no-preference) {
  html:has([data-snap-root]) {
    scroll-snap-type: y proximity;
  }
}

@media (prefers-reduced-motion: no-preference) {
  html {
    scroll-behavior: smooth;
  }

  /* Progressive enhancement: browsers without scroll-driven animations
     simply show the boxes. */
  @supports (animation-timeline: view()) {
    @keyframes box-in {
      from {
        opacity: 0;
        transform: translateY(8px);
      }
      to {
        opacity: 1;
        transform: none;
      }
    }
    .box-reveal {
      animation: box-in linear both;
      animation-timeline: view();
      animation-range: entry 0% entry 60%;
    }
  }
}
```

- [ ] **Step 5: Create `components/box.tsx`**

```tsx
import { cn } from "@/lib/utils";

// Square outlined box. The border follows the text colour, so the same box
// works on cream and on inverted-ink halves.
export function Box({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("border border-current", className)} {...props} />;
}
```

- [ ] **Step 6: Create `components/site-header.tsx`**

```tsx
import Link from "next/link";
import { cn } from "@/lib/utils";

type Active = "shop" | "about";

const LINKS: { key: Active; href: string; label: string }[] = [
  { key: "shop", href: "/shop", label: "Shop" },
  { key: "about", href: "/about", label: "About" },
];

function NavLinks({ active }: { active?: Active }) {
  return (
    <>
      {LINKS.map(({ key, href, label }) => (
        <Link
          key={key}
          href={href}
          aria-current={active === key ? "page" : undefined}
          className={cn(
            "border border-brand-ink px-4 py-2 text-xs uppercase tracking-widest",
            "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ink",
            active === key
              ? "bg-brand-ink text-brand-cream"
              : "hover:bg-brand-ink/10",
          )}
        >
          {label}
        </Link>
      ))}
    </>
  );
}

export function SiteHeader({ active }: { active?: Active }) {
  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-brand-ink bg-brand-cream text-brand-ink">
      <div className="mx-auto grid h-14 max-w-[100rem] grid-cols-[1fr_auto_1fr] items-center px-4 md:px-10">
        <nav aria-label="Main" className="hidden gap-2 md:flex">
          <NavLinks active={active} />
        </nav>
        <details className="relative md:hidden">
          <summary className="inline-block cursor-pointer list-none border border-brand-ink px-4 py-2 text-xs uppercase tracking-widest">
            Menu
          </summary>
          <nav
            aria-label="Main"
            className="absolute left-0 top-full mt-2 flex w-40 flex-col gap-2 border border-brand-ink bg-brand-cream p-2"
          >
            <NavLinks active={active} />
          </nav>
        </details>
        <Link href="/" className="justify-self-center">
          <img src="/logo.svg" alt="TWOGATHER" className="h-7 w-auto md:h-8" />
        </Link>
        <div aria-hidden />
      </div>
    </header>
  );
}
```

- [ ] **Step 7: Run the test, typecheck, lint**

Run: `npx playwright test tests/public-routes.spec.ts --project=chromium` → Expected: PASS (the pages 404 but stay on their path).
Run: `npx tsc --noEmit && npx eslint components/box.tsx components/site-header.tsx tests/public-routes.spec.ts`

- [ ] **Step 8: Commit**

```bash
git add proxy.ts "app/(app)/globals.css" components/box.tsx components/site-header.tsx tests/public-routes.spec.ts
git commit -m "feat: add redesign foundation (box, header, snap CSS, public routes)" -m "Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01VF6tzhJnyRhmV8MCivpm5f"
```

---

### Task 2: Single-screen landing page

**Files:**
- Modify: `app/(app)/page.tsx`, `tests/homepage.spec.ts`
- Delete: `components/product-grid.tsx`, `components/product-card.tsx`

- [ ] **Step 1: Rewrite `tests/homepage.spec.ts` (the product-grid tests move to `/shop` in Task 3)**

```ts
import { test, expect } from '@playwright/test'

test('landing has the tagline as its single h1, the tag, and a CTA to /shop', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Good coffee brings us together.')
  await expect(page.getByText('Specialty Coffee', { exact: true })).toBeVisible()

  await page.getByRole('link', { name: 'Shop drip bags' }).click()
  await expect(page).toHaveURL(/\/shop$/)
})

test('desktop landing fits in a single screen', async ({ page, isMobile }) => {
  test.skip(isMobile, 'single-screen layout is desktop only')
  await page.goto('/')
  const overflow = await page.evaluate(
    () => document.documentElement.scrollHeight - window.innerHeight,
  )
  expect(overflow).toBeLessThanOrEqual(1)
})

test('landing no longer renders a product grid', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('link', { name: /house blend/i })).toHaveCount(0)
})
```

- [ ] **Step 2: Run to verify failure**

Run: `npx playwright test tests/homepage.spec.ts --project=chromium`
Expected: FAIL (old landing has a different h1 and a grid).

- [ ] **Step 3: Rewrite `app/(app)/page.tsx`**

```tsx
import Link from "next/link";
import { Box } from "@/components/box";
import { SiteHeader } from "@/components/site-header";

export default function Home() {
  return (
    <main className="min-h-dvh bg-brand-cream text-brand-ink">
      <SiteHeader />
      <div className="mx-auto flex min-h-dvh max-w-[100rem] flex-col justify-center px-4 pb-10 pt-24 md:px-10">
        <div className="relative mx-auto w-full max-w-6xl">
          <Box className="absolute bottom-full right-[8%] border-b-0 bg-brand-cream px-6 py-3 text-xs uppercase tracking-widest">
            Specialty Coffee
          </Box>
          <Box className="px-6 py-8 md:px-16 md:py-12">
            <h1 className="text-center font-serif text-[clamp(2.5rem,8vw,7rem)] italic leading-[0.95] tracking-tight">
              Good coffee brings us together.
            </h1>
          </Box>
          <div className="mt-[-1px] flex flex-col md:flex-row md:items-start">
            <Box className="px-5 py-4 md:ml-[15%] md:w-72">
              <p>
                Each single-serve drip bag hangs straight over your cup and
                filters slowly.
              </p>
            </Box>
            <Box className="px-5 py-4 md:-ml-px md:mt-6 md:w-72">
              <p>
                A full pour-over without the equipment — specialty coffee,
                brewed anywhere.
              </p>
            </Box>
            <Link
              href="/shop"
              className="mt-6 self-start border border-brand-ink bg-brand-ink px-6 py-3 text-xs uppercase tracking-widest text-brand-cream hover:bg-brand-cream hover:text-brand-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ink md:ml-8 md:mt-10"
            >
              Shop drip bags
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
```

- [ ] **Step 4: Remove the orphaned grid and card**

Run: `grep -rn "product-grid\|product-card" app components lib tests` → Expected: only the two files themselves. Then `git rm components/product-grid.tsx components/product-card.tsx`.

- [ ] **Step 5: Run tests, typecheck**

Run: `npx playwright test tests/homepage.spec.ts` (both projects) → Expected: PASS. If "fits in a single screen" fails, reduce the headline `clamp()` maximum or the container padding; do not weaken the assertion.
Run: `npx tsc --noEmit`.

- [ ] **Step 6: Commit**

```bash
git add "app/(app)/page.tsx" tests/homepage.spec.ts
git commit -m "feat: single-screen landing page with boxed headline and CTA" -m "Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01VF6tzhJnyRhmV8MCivpm5f"
```

(`git rm` already staged the two deletions; they are included in this commit.)

---

### Task 3: `/shop` snap-scroll page and `ProductPanel`

**Files:**
- Create: `lib/product-labels.ts`, `components/buy-button.tsx`, `components/product-panel.tsx`, `components/product-dots.tsx`, `app/(app)/shop/page.tsx`, `tests/shop.spec.ts`

**Interfaces:**
- Produces: `ProductPanel({ product, index, as })`, `BuyButton({ product, scheme })`, `ProductDots({ items: { slug: string; name: string }[] })`.
- Consumes: `getProducts()` from `@/lib/products`, `formatPrice` from `@/lib/format`.

- [ ] **Step 1: Write the failing tests**

Create `tests/shop.spec.ts`:

```ts
import { test, expect } from '@playwright/test'

const DRIP = 'house-blend--drip-coffee'
const SOLD_OUT = 'testing-sold-out-product'

test('shop shows CMS products as panels, not hard-coded data', async ({ page }) => {
  await page.goto('/shop')
  // exact:true because other products also start with "House Blend".
  const heading = page.getByRole('heading', { name: 'House Blend — Drip Coffee', exact: true })
  await expect(heading).toBeVisible()
  await expect(page.getByText('$14.90')).toBeVisible()
  await expect(page.locator(`[id="${DRIP}"]`).getByRole('img').first()).toBeVisible()
})

test('a sold-out product shows a disabled sold-out control', async ({ page }) => {
  await page.goto('/shop')
  await expect(
    page.locator(`[id="${SOLD_OUT}"]`).getByRole('button', { name: /sold out/i }),
  ).toBeDisabled()
})

test('/shop#slug deep link brings that panel into view', async ({ page }) => {
  await page.goto(`/shop#${SOLD_OUT}`)
  await expect(page.locator(`[id="${SOLD_OUT}"]`)).toBeInViewport()
})

test('the URL hash follows the panel in view while scrolling', async ({ page }) => {
  await page.goto('/shop')
  const ids = await page.locator('main section[id]').evaluateAll((els) => els.map((e) => e.id))
  expect(ids.length).toBeGreaterThan(1)
  await page.locator(`[id="${ids[1]}"]`).scrollIntoViewIfNeeded()
  await expect(page).toHaveURL(new RegExp(`#${ids[1]}$`))
})

test('dot navigator links jump to a panel', async ({ page, isMobile }) => {
  test.skip(isMobile, 'dot navigator is desktop only')
  await page.goto('/shop')
  await page.getByRole('link', { name: 'Testing Sold Out Product', exact: true }).first().click()
  await expect(page).toHaveURL(new RegExp(`#${SOLD_OUT}$`))
})

test('desktop snap scrolling is on, and off for reduced motion', async ({ page, isMobile }) => {
  test.skip(isMobile, 'snap is desktop only')
  await page.goto('/shop')
  const snap = () => page.evaluate(() => getComputedStyle(document.documentElement).scrollSnapType)
  expect(await snap()).toContain('y')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  expect(await snap()).toBe('none')
})

test('panel names link to their product page and are keyboard reachable', async ({ page }) => {
  await page.goto('/shop')
  const link = page.getByRole('link', { name: 'House Blend — Drip Coffee', exact: true })
  await link.focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(new RegExp(`/products/${DRIP}$`))
})
```

Note: the dot-nav test's link name matches both the dot (aria-label) and the panel-name link; `.first()` takes the first in DOM order, which is the dot navigator (rendered before the panels). Keep that order in the page.

- [ ] **Step 2: Run to verify failure**

Run: `npx playwright test tests/shop.spec.ts --project=chromium`
Expected: FAIL (`/shop` 404s).

- [ ] **Step 3: Create `lib/product-labels.ts`**

```ts
export const PROCESS_LABELS: Record<string, string> = {
  washed: "Washed",
  natural: "Natural",
  honey: "Honey",
  other: "Other",
};

export const ROAST_LEVEL_LABELS: Record<string, string> = {
  light: "Light",
  medium: "Medium",
  dark: "Dark",
};
```

- [ ] **Step 4: Create `components/buy-button.tsx`**

```tsx
import type { Product } from "@/payload-types";
import { cn } from "@/lib/utils";

// PLACEHOLDER until Stripe Checkout (Phase 3) is merged. Stage 2 of the
// redesign replaces this body with Phase 3's `<form action={buyNow}>`.
export function BuyButton({
  product,
  scheme,
}: {
  product: Product;
  scheme: "cream" | "ink";
}) {
  return (
    <button
      type="button"
      disabled
      className={cn(
        "border border-current px-6 py-3 text-xs uppercase tracking-widest disabled:cursor-not-allowed",
        product.inStock
          ? scheme === "ink"
            ? "bg-brand-cream text-brand-ink"
            : "bg-brand-ink text-brand-cream"
          : "bg-transparent",
      )}
    >
      {product.inStock ? "Buy Now" : "Sold out"}
    </button>
  );
}
```

- [ ] **Step 5: Create `components/product-panel.tsx`**

```tsx
import Image from "next/image";
import Link from "next/link";
import type { Product } from "@/payload-types";
import { Box } from "@/components/box";
import { BuyButton } from "@/components/buy-button";
import { formatPrice } from "@/lib/format";
import { PROCESS_LABELS, ROAST_LEVEL_LABELS } from "@/lib/product-labels";
import { cn } from "@/lib/utils";

// Three block layouts behind the product image, picked by index. Rectangles
// use fixed ink opacity steps only (no new colours).
const COMPOSITIONS = [
  ["left-0 top-0 h-3/5 w-2/3", "bottom-0 right-0 h-1/2 w-3/5", "bottom-0 left-0 h-2/5 w-1/3"],
  ["right-0 top-0 h-2/3 w-1/2", "bottom-0 left-0 h-1/2 w-3/5", "bottom-0 right-0 h-1/4 w-1/3"],
  ["left-0 top-1/4 h-1/2 w-full", "right-0 top-0 h-1/4 w-1/2", "bottom-0 left-0 h-1/4 w-2/5"],
];
const TINTS = ["bg-brand-ink/90", "bg-brand-ink/60", "bg-brand-ink/15"];

export function ProductPanel({
  product,
  index,
  as: Heading,
}: {
  product: Product;
  index: number;
  as: "h1" | "h2";
}) {
  const scheme = index % 2 === 0 ? "cream" : "ink";
  const image = typeof product.image === "object" ? product.image : null;
  const titleId = `${product.slug}-title`;

  const stats = [
    { label: "Origin", value: product.origin },
    { label: "Process", value: product.process ? PROCESS_LABELS[product.process] ?? product.process : null },
    { label: "Roast", value: product.roastLevel ? ROAST_LEVEL_LABELS[product.roastLevel] ?? product.roastLevel : null },
    { label: "Tasting notes", value: product.tastingNotes },
  ].filter((s): s is { label: string; value: string } => Boolean(s.value));

  return (
    <section
      id={product.slug ?? undefined}
      aria-labelledby={titleId}
      className="grid min-h-dvh snap-start md:grid-cols-2"
    >
      {/* Left half: tint composition + image */}
      <div
        className={cn(
          "relative min-h-[55dvh] overflow-hidden md:min-h-dvh",
          scheme === "ink" ? "bg-brand-cream" : "bg-brand-ink/10",
        )}
      >
        {COMPOSITIONS[index % COMPOSITIONS.length].map((position, i) => (
          <div key={i} aria-hidden className={cn("absolute", position, TINTS[i])} />
        ))}
        <div className="absolute inset-0 px-8 pb-8 pt-20 md:px-16 md:pb-16 md:pt-24">
          <div className="relative h-full w-full">
            {image?.url ? (
              <Image
                src={image.url}
                alt={image.alt ?? product.name}
                fill
                sizes="(min-width: 768px) 50vw, 100vw"
                className="object-contain drop-shadow-[0_20px_30px_rgba(55,30,15,0.35)]"
              />
            ) : null}
          </div>
        </div>
      </div>

      {/* Right half: boxes + footer bar */}
      <div
        className={cn(
          "flex flex-col px-5 pt-8 md:px-10 md:pt-24",
          scheme === "ink" ? "bg-brand-ink text-brand-cream" : "bg-brand-cream text-brand-ink",
        )}
      >
        <div className="my-auto flex flex-col py-10">
          {product.process ? (
            <Box className="box-reveal ml-[45%] w-fit px-6 py-2 text-xs uppercase tracking-widest">
              {PROCESS_LABELS[product.process] ?? product.process}
            </Box>
          ) : null}
          <Box className="box-reveal -mt-px px-6 py-6 md:px-10">
            <Heading
              id={titleId}
              className="font-serif text-4xl italic leading-none md:text-6xl"
            >
              {Heading === "h2" ? (
                <Link
                  href={`/products/${product.slug}`}
                  className="hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current"
                >
                  {product.name}
                </Link>
              ) : (
                product.name
              )}
            </Heading>
          </Box>
          <Box className="box-reveal -mt-px px-6 py-5 md:px-10">
            <p>{product.description}</p>
          </Box>
          {stats.length > 0 ? (
            <dl className="-mt-px grid grid-cols-2 md:grid-cols-4">
              {stats.map(({ label, value }) => (
                <Box key={label} className="box-reveal -ml-px -mt-px px-4 py-3 first:ml-0">
                  <dt className="text-xs uppercase tracking-widest">{label}</dt>
                  <dd className="mt-1 font-serif italic">{value}</dd>
                </Box>
              ))}
            </dl>
          ) : null}
        </div>

        <div className="flex items-center justify-between border-t border-current py-5">
          <p className="font-serif text-2xl italic">{formatPrice(product.priceInCents)}</p>
          <BuyButton product={product} scheme={scheme} />
        </div>
      </div>
    </section>
  );
}
```

- [ ] **Step 6: Create `components/product-dots.tsx` (client)**

```tsx
"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

// Dot navigator + URL-hash sync for /shop. Native anchors do the jumping;
// this only tracks which panel is centred and mirrors it into the hash.
export function ProductDots({ items }: { items: { slug: string; name: string }[] }) {
  const [active, setActive] = useState<string | undefined>(items[0]?.slug);

  useEffect(() => {
    const sections = items
      .map((i) => document.getElementById(i.slug))
      .filter((el): el is HTMLElement => el !== null);

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          setActive(entry.target.id);
          // Never write the hash at the very top: it would fight a
          // /shop#slug deep link that the browser has not scrolled to yet.
          if (window.scrollY >= 8) {
            history.replaceState(null, "", `#${entry.target.id}`);
          }
        }
      },
      { rootMargin: "-50% 0px -50% 0px" },
    );
    sections.forEach((s) => observer.observe(s));
    return () => observer.disconnect();
  }, [items]);

  return (
    <nav
      aria-label="Products"
      className="fixed left-3 top-1/2 z-40 hidden -translate-y-1/2 flex-col gap-3 md:flex"
    >
      {items.map(({ slug, name }) => (
        <a
          key={slug}
          href={`#${slug}`}
          aria-label={name}
          aria-current={active === slug ? "true" : undefined}
          className={cn(
            "block h-3 w-3 border border-brand-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ink",
            active === slug ? "bg-brand-ink" : "bg-brand-cream",
          )}
        />
      ))}
    </nav>
  );
}
```

- [ ] **Step 7: Create `app/(app)/shop/page.tsx`**

```tsx
import type { Product } from "@/payload-types";
import { ProductDots } from "@/components/product-dots";
import { ProductPanel } from "@/components/product-panel";
import { SiteHeader } from "@/components/site-header";
import { getProducts } from "@/lib/products";

export const dynamic = "force-dynamic";
export const metadata = { title: "Shop — TWOGATHER" };

export default async function ShopPage() {
  const products = (await getProducts()).filter(
    (p): p is Product & { slug: string } => Boolean(p.slug),
  );

  return (
    <main data-snap-root className="bg-brand-cream text-brand-ink">
      <SiteHeader active="shop" />
      <h1 className="sr-only">Shop</h1>
      {products.length === 0 ? (
        <p className="mx-auto max-w-md px-5 pb-24 pt-32 text-center">
          No products are available right now — check back soon.
        </p>
      ) : (
        <>
          <ProductDots items={products.map((p) => ({ slug: p.slug, name: p.name }))} />
          {products.map((product, index) => (
            <ProductPanel key={product.id} product={product} index={index} as="h2" />
          ))}
        </>
      )}
    </main>
  );
}
```

- [ ] **Step 8: Run tests, typecheck, lint**

Run: `npx playwright test tests/shop.spec.ts` (both projects) → Expected: PASS.
If the hash-follow test is flaky, wait on `toHaveURL` with its default polling; do not add `waitForTimeout`.
Run: `npx tsc --noEmit && npx eslint components/product-panel.tsx components/product-dots.tsx components/buy-button.tsx "app/(app)/shop/page.tsx"`
Then eyeball `/shop` in a browser at 1280x720 and iPhone width (screenshots via the browser tools) and confirm: tint blocks visible behind the image, boxes touch/overlap cleanly, price bar visible without scrolling inside the panel.

- [ ] **Step 9: Commit**

```bash
git add lib/product-labels.ts components/buy-button.tsx components/product-panel.tsx components/product-dots.tsx "app/(app)/shop/page.tsx" tests/shop.spec.ts
git commit -m "feat: add /shop snap-scroll page with product panels" -m "Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01VF6tzhJnyRhmV8MCivpm5f"
```

---

### Task 4: `/about` page with placeholder copy

**Files:**
- Create: `lib/about-content.ts`, `app/(app)/about/page.tsx`, `tests/about.spec.ts`

- [ ] **Step 1: Write the failing test**

Create `tests/about.spec.ts`:

```ts
import { test, expect } from '@playwright/test'

test('about page renders its heading, sections and stays public', async ({ page }) => {
  await page.goto('/about')
  expect(new URL(page.url()).pathname).toBe('/about')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('About us')
  await expect(page.getByRole('heading', { level: 2, name: 'Our story' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Shop' })).toHaveAttribute('href', '/shop')
})
```

- [ ] **Step 2: Run to verify failure**

Run: `npx playwright test tests/about.spec.ts --project=chromium` → Expected: FAIL (404).

- [ ] **Step 3: Create `lib/about-content.ts`**

```ts
// PLACEHOLDER COPY. Written as filler at the owner's request; replace with the
// real brand story before launch. Keep it free of verifiable facts (founding
// year, awards, certifications, sourcing claims, named people).
export const aboutContent = {
  heading: "About us",
  statement: "Good coffee brings us together.",
  story: {
    title: "Our story",
    paragraphs: [
      "TWOGATHER makes single-serve drip bags: specialty coffee you can brew over any cup, anywhere.",
      "We believe good coffee should be simple to make and worth sharing.",
    ],
  },
  values: [
    "Brew it your way, wherever you are.",
    "Keep it simple, keep it good.",
    "Coffee tastes better together.",
  ],
  philosophy: {
    title: "Our philosophy",
    body: "A great cup should not need special equipment. A drip bag, hot water and a few minutes are enough.",
  },
  vision: {
    title: "Vision statement",
    body: "To make specialty coffee an easy, everyday way to bring people together.",
  },
};
```

- [ ] **Step 4: Create `app/(app)/about/page.tsx`**

```tsx
import { Box } from "@/components/box";
import { SiteHeader } from "@/components/site-header";
import { aboutContent as c } from "@/lib/about-content";

export const metadata = { title: "About — TWOGATHER" };

export default function AboutPage() {
  return (
    <main className="bg-brand-cream text-brand-ink md:grid md:grid-cols-2">
      <SiteHeader active="about" />

      {/* Left half: fixed on desktop, banner on mobile */}
      <div className="flex min-h-[45dvh] flex-col justify-end gap-6 bg-brand-ink px-5 pb-10 pt-24 text-brand-cream md:fixed md:inset-y-0 md:left-0 md:min-h-0 md:w-1/2 md:flex-row md:items-end md:justify-between md:px-10">
        <h1 className="font-serif text-6xl italic leading-none md:text-8xl">{c.heading}</h1>
        <p className="max-w-xs">{c.statement}</p>
      </div>

      {/* Right half: scrolls */}
      <div className="flex flex-col gap-10 px-5 py-16 md:col-start-2 md:px-10 md:pt-28">
        <section aria-labelledby="story">
          <h2 id="story" className="mb-6 font-serif text-4xl italic md:text-5xl">
            {c.story.title}
          </h2>
          <div className="flex flex-col gap-4">
            {c.story.paragraphs.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
          <div className="mt-8 grid md:grid-cols-3">
            {c.values.map((v) => (
              <Box key={v} className="-mt-px px-5 py-4 md:-ml-px md:first:ml-0">
                {v}
              </Box>
            ))}
          </div>
        </section>

        <section aria-labelledby="philosophy" className="flex flex-col gap-3">
          <h2 id="philosophy" className="text-xs uppercase tracking-widest">
            {c.philosophy.title}
          </h2>
          <p>{c.philosophy.body}</p>
        </section>

        <section aria-labelledby="vision">
          <Box className="px-6 py-6">
            <h2 id="vision" className="mb-3 text-xs uppercase tracking-widest">
              {c.vision.title}
            </h2>
            <p>{c.vision.body}</p>
          </Box>
        </section>
      </div>
    </main>
  );
}
```

- [ ] **Step 5: Run tests, typecheck, view**

Run: `npx playwright test tests/about.spec.ts` (both projects) → Expected: PASS.
Run: `npx tsc --noEmit`. Screenshot `/about` at desktop and mobile widths; confirm the ink half stays fixed on desktop while the right column scrolls, and that on mobile the ink block is a top banner.

- [ ] **Step 6: Commit**

```bash
git add lib/about-content.ts "app/(app)/about/page.tsx" tests/about.spec.ts
git commit -m "feat: add /about page with placeholder copy" -m "Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01VF6tzhJnyRhmV8MCivpm5f"
```

---

### Task 5: Accessibility and responsive tests, colour audit, full verification

**Files:**
- Modify: `tests/accessibility.spec.ts`, `tests/responsive.spec.ts`

- [ ] **Step 1: Replace `tests/accessibility.spec.ts`**

```ts
import { test, expect } from '@playwright/test'

for (const path of ['/', '/shop', '/about']) {
  test(`${path} has one h1 and accessible images and links`, async ({ page }) => {
    await page.goto(path)
    // Scoped to `main`: excludes the Next.js dev-only route indicator overlay.
    const content = page.locator('main')

    const h1s = content.getByRole('heading', { level: 1 })
    await expect(h1s).toHaveCount(1)

    for (const image of await content.getByRole('img').all()) {
      await expect(image).toHaveAccessibleName(/.+/)
    }
    for (const link of await content.getByRole('link').all()) {
      await expect(link).toHaveAccessibleName(/.+/)
    }
  })
}

test('header nav links are keyboard focusable', async ({ page, isMobile }) => {
  test.skip(isMobile, 'mobile uses the details menu')
  await page.goto('/')
  const shop = page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Shop' })
  await shop.focus()
  await expect(shop).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/shop$/)
})
```

(The old "product page is keyboard reachable from `/`" test is superseded by the panel-link test in `shop.spec.ts`.)

- [ ] **Step 2: Replace `tests/responsive.spec.ts`**

```ts
import { test, expect, devices } from '@playwright/test'

test.use({ ...devices['iPhone 13'] })

for (const path of ['/', '/shop', '/about']) {
  test(`${path} is usable on a mobile viewport without horizontal scroll`, async ({ page }) => {
    await page.goto(path)
    await expect(page.getByRole('heading').first()).toBeAttached()
    const overflowX = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    )
    expect(overflowX).toBeLessThanOrEqual(1)
  })
}

test('/shop shows a known product on mobile', async ({ page }) => {
  await page.goto('/shop')
  await expect(
    page.getByRole('heading', { name: 'House Blend — Drip Coffee', exact: true }),
  ).toBeVisible()
})

test('mobile menu opens and lists the nav links', async ({ page }) => {
  await page.goto('/')
  await page.getByText('Menu', { exact: true }).click()
  await expect(page.getByRole('link', { name: 'About' })).toBeVisible()
})
```

- [ ] **Step 3: Run the full suite**

Run: `npx playwright test`
Expected: everything passes in both projects. The pre-existing `product-detail.spec.ts` must still pass **unchanged** (this stage does not touch the product page). Any failure that also failed in the Task 0 baseline is pre-existing: report it, don't fix it here.

- [ ] **Step 4: Colour audit (no new colours)**

Run: `git diff master -- app components lib tailwind.config.ts | grep -nE '^\+.*(#[0-9a-fA-F]{3,8}\b|rgb\(|rgba\(|hsl\(|(bg|text|border)-(red|blue|green|yellow|gray|slate|zinc|neutral|stone|white|black)\b)'`
Expected: only the ink shadow `rgba(55,30,15,0.35)` in `product-panel.tsx` and the existing `brand` hex lines already on master. Anything else is a violation: fix it.

- [ ] **Step 5: Typecheck, lint, production build**

Run: `npx tsc --noEmit && npx eslint components app/\(app\)/page.tsx app/\(app\)/shop app/\(app\)/about lib tests && npm run build`
Expected: clean; `/` and `/about` prerendered as static, `/shop` dynamic.

- [ ] **Step 6: Design review**

Invoke the `web-design-guidelines` skill on: `components/site-header.tsx`, `components/product-panel.tsx`, `components/product-dots.tsx`, `app/(app)/page.tsx`, `app/(app)/shop/page.tsx`, `app/(app)/about/page.tsx`. Fix every high-severity finding (focus visibility, contrast, names, motion). Record medium/low findings in the PR description.

- [ ] **Step 7: Commit**

```bash
git add tests/accessibility.spec.ts tests/responsive.spec.ts
git commit -m "test: cover landing, shop and about accessibility and responsiveness" -m "Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01VF6tzhJnyRhmV8MCivpm5f"
```

Stage 1 is now complete and independently mergeable: `/`, `/shop`, `/about` are redesigned, `/products/[slug]` is unchanged, and Buy Now is still the disabled placeholder exactly as on `master`.

---

### Task 6 (Stage 2, BLOCKED): Bring the product page and checkout UI onto the redesign

**Blocked until:** Phase 3 (`checkout-phase3`) is merged to `master`. Confirm with `git log master --oneline | grep -i "buy now server action"` and that `app/(app)/products/[slug]/actions.ts` exists on `master`.

**Files:**
- Modify: `app/(app)/products/[slug]/page.tsx`, `app/(app)/products/[slug]/not-found.tsx`, `app/(app)/checkout/success/page.tsx`, `components/buy-button.tsx`, `tests/product-detail.spec.ts`

- [ ] **Step 1: Rebase onto the new `master`**

Run: `git fetch origin && git rebase origin/master`
Resolve the expected conflict in `proxy.ts` by keeping both sides (`admin|api|products|checkout|shop|about`) and both comment lines. Run `npx tsc --noEmit` and the full suite before continuing; everything (including Phase 3's `checkout.spec.ts` and `webhook.spec.ts`) must be green on the rebased branch first.

- [ ] **Step 2: Make `BuyButton` the real Buy Now form (move Phase 3's form verbatim)**

Replace the body of `components/buy-button.tsx`. Keep the same props and the same visual classes; only the element structure changes:

```tsx
import type { Product } from "@/payload-types";
import { buyNow } from "@/app/(app)/products/[slug]/actions";
import { cn } from "@/lib/utils";

// Only `productId` is sent. The server re-reads the price from Payload.
export function BuyButton({ product, scheme }: { product: Product; scheme: "cream" | "ink" }) {
  return (
    <form action={buyNow}>
      <input type="hidden" name="productId" value={product.id} />
      <button
        type="submit"
        disabled={!product.inStock}
        className={cn(
          "border border-current px-6 py-3 text-xs uppercase tracking-widest disabled:cursor-not-allowed",
          product.inStock
            ? scheme === "ink"
              ? "bg-brand-cream text-brand-ink"
              : "bg-brand-ink text-brand-cream"
            : "bg-transparent",
        )}
      >
        {product.inStock ? "Buy Now" : "Sold out"}
      </button>
    </form>
  );
}
```

Accessible names must stay `Buy Now` / `Sold out`: Phase 3's `checkout.spec.ts` queries `/buy now/i` and `/sold out/i` and locates the form via `page.locator('form').filter({ has: <button> })`.

- [ ] **Step 3: Move `/products/[slug]` onto `ProductPanel`**

Replace the page body (keep `notFound()` and `getProductBySlug`; delete the local `PROCESS_LABELS`/`ROAST_LEVEL_LABELS`, now in `lib/product-labels.ts`):

```tsx
import { notFound } from "next/navigation";
import { ProductPanel } from "@/components/product-panel";
import { SiteHeader } from "@/components/site-header";
import { getProductBySlug } from "@/lib/products";

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  return (
    <main className="bg-brand-cream text-brand-ink">
      <SiteHeader active="shop" />
      <ProductPanel product={product} index={0} as="h1" />
    </main>
  );
}
```

- [ ] **Step 4: Restyle `not-found.tsx` and the success page (copy and behaviour unchanged)**

Add `<SiteHeader />` and wrap content in `Box`, keeping `pt-24` clearance for the fixed header. **Keep the exact copy and rules:** not-found heading `We couldn't find that coffee.`; success page heading `Thank you`, text containing `confirming your payment`, and **no** element whose text matches `/confirmed|paid/i`. The success page still reads no query params and no database.

- [ ] **Step 5: Update `tests/product-detail.spec.ts`**

Only if Phase 3 has not already changed them: the Buy Now assertion is `toBeEnabled()` (Phase 3 Task 3), while the sold-out test keeps `toBeDisabled()`. Run and confirm all four Phase 3 + Phase 2 product tests pass against the panel layout: name heading, `$14.90`, `Tulio Mambrini, Brasil`, `Chocolate Truffle, Dark Cherry`, 404 copy, sold-out disabled.

- [ ] **Step 6: Full verification**

Run: `npx tsc --noEmit && npx playwright test && npm run build`
Expected: all pass, including Phase 3's checkout tests (Buy Now still reaches `checkout.stripe.com`; a browser-supplied price is still ignored; a sold-out product still cannot start Checkout with the button re-enabled).
Manual check with the sandbox key: press Buy Now from **both** `/products/<slug>` and a `/shop` panel; Stripe Checkout must show the price stored in Payload.
Re-run the `web-design-guidelines` review on the changed files and the colour audit from Task 5 Step 4.

- [ ] **Step 7: Commit**

```bash
git add "app/(app)/products/[slug]/page.tsx" "app/(app)/products/[slug]/not-found.tsx" "app/(app)/checkout/success/page.tsx" components/buy-button.tsx tests/product-detail.spec.ts
git commit -m "feat: move product page, Buy Now and success page onto the redesign" -m "Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01VF6tzhJnyRhmV8MCivpm5f"
```

---

## Risks and open items

1. **Phase 3 timing.** Stage 2 cannot start until Phase 3 merges. Stage 1 can merge on its own (nothing in it depends on Stripe), but until Stage 2 the product page keeps its old look and `/shop` panels show a disabled Buy Now.
2. **Port 3000 collision** with another session's dev server (Task 0 Step 2).
3. **Landing single-screen assertion** depends on viewport height (desktop project is 1280x720). Adjust the headline `clamp()` if it fails.
4. **`animation-timeline: view()`** is not in every browser; the reveal is progressive enhancement and boxes are visible without it. Snap uses `:has()` (broadly supported); without it `/shop` is a normal scrolling page.
5. **Shared DB test data.** Tests assume the two named products exist. They do not create or delete data.
6. **`payload-types.ts`** is regenerated by Payload on dev start and by Phase 3; this plan does not edit it. If `product.slug` typing differs after Phase 3, the type-guard filter in `shop/page.tsx` is the only spot to adjust.
7. **About copy is placeholder**; replace `lib/about-content.ts` before launch.
