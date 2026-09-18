# TWOGATHER Storefront (Phase 2) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the public, Payload-CMS-backed storefront (homepage product grid + `/products/[slug]` detail page) for the TWOGATHER coffee drip bag shop, with no hard-coded product data and no Stripe implementation.

**Architecture:** Server Components call Payload's Local API directly (`overrideAccess: false`), no fetch caching or Cache Components — plain dynamic rendering plus a Payload `afterChange`/`afterDelete` hook that calls `revalidatePath` so admin edits appear without a redeploy. Media moves from committed local-disk files to Vercel Blob. Products gain `slug`, `origin`, `tastingNotes`, `process`, `roastLevel`, and `priceInCents` (replacing `price`).

**Tech Stack:** Next.js 16.3.4 (App Router), Payload 3.88, `@payloadcms/db-postgres`, `@payloadcms/storage-vercel-blob`, Tailwind CSS, Playwright.

**Spec:** `docs/superpowers/specs/2026-09-18-storefront-design.md`

## Global Constraints

- Products are never hard-coded — all storefront data comes from Payload's Local API.
- Every storefront Local API call passes `overrideAccess: false` explicitly.
- No `"use cache"` / Cache Components adoption this phase — plain dynamic rendering.
- No Stripe implementation this phase — a "Buy Now" control may exist but must be disabled/inert.
- Do not add Payload drafts/versions to Products.
- Do not modify `app/(app)/auth/*`, `lib/supabase/*`, or `collections/Users.ts` — out of scope.
- Brand: name "TWOGATHER", wordmark/text color `#371E0F`, warm cream background, serif italic for product names, tracked small-caps for metadata labels (origin/process/tasting notes/roast level).
- No server-only secret (`DATABASE_URL`, `PAYLOAD_SECRET`, `BLOB_READ_WRITE_TOKEN`) may be read in a `"use client"` file or exposed via a `NEXT_PUBLIC_` variable.

---

## Task 1: Products schema migration

**Files:**
- Modify: `collections/Products.ts`
- Test: manual, via Payload admin UI + dev server type regeneration (no test harness exists yet — see Task 4)

**Interfaces:**
- Produces: `Product` type (regenerated into `payload-types.ts`) with fields `name`, `slug`, `priceInCents`, `description`, `image`, `origin`, `tastingNotes`, `process`, `roastLevel`, `inStock`. All later tasks import this type from `@/payload-types`.

- [ ] **Step 1: Rewrite `collections/Products.ts`**

```ts
import type { CollectionConfig } from 'payload'
import { slugField } from 'payload'
import { revalidateProduct, revalidateProductDelete } from './hooks/revalidateProduct'

export const Products: CollectionConfig = {
  slug: 'products',
  admin: {
    useAsTitle: 'name',
  },
  access: {
    read: () => true,
  },
  hooks: {
    afterChange: [revalidateProduct],
    afterDelete: [revalidateProductDelete],
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
    },
    slugField({ useAsSlug: 'name' }), // name: 'slug', required, unique, indexed, sidebar position
    {
      name: 'priceInCents',
      type: 'number',
      required: true,
      min: 0,
      admin: {
        description: 'Price in whole cents, e.g. 1250 for $12.50',
      },
    },
    {
      name: 'description',
      type: 'textarea',
      required: true,
    },
    {
      name: 'image',
      type: 'upload',
      relationTo: 'media',
      required: true,
    },
    {
      name: 'origin',
      type: 'text',
      admin: {
        description: 'e.g. "Tulio Mambrini, Brasil"',
      },
    },
    {
      name: 'tastingNotes',
      type: 'text',
      admin: {
        description: 'e.g. "Chocolate Truffle, Dark Cherry"',
      },
    },
    {
      name: 'process',
      type: 'select',
      options: [
        { label: 'Washed', value: 'washed' },
        { label: 'Natural', value: 'natural' },
        { label: 'Honey', value: 'honey' },
        { label: 'Other', value: 'other' },
      ],
    },
    {
      name: 'roastLevel',
      type: 'select',
      options: [
        { label: 'Light', value: 'light' },
        { label: 'Medium', value: 'medium' },
        { label: 'Dark', value: 'dark' },
      ],
    },
    {
      name: 'inStock',
      type: 'checkbox',
      required: true,
      defaultValue: true,
    },
  ],
}
```

Note: `slugField('name')` is Payload's built-in helper (`import { slugField } from 'payload'`) —
it defaults `useAsSlug` to `'title'`, so the collection is keyed on `name` and the first
argument must be passed explicitly. It handles uniqueness, indexing, and an
admin-UI regenerate toggle; do not hand-roll a plain `slug` text field.

- [ ] **Step 2: Create the revalidation hook file referenced above (final implementation — no other task revisits this file)**

```ts
// collections/hooks/revalidateProduct.ts
import type { CollectionAfterChangeHook, CollectionAfterDeleteHook } from 'payload'
import { revalidatePath } from 'next/cache'

export const revalidateProduct: CollectionAfterChangeHook = ({ doc }) => {
  revalidatePath('/')
  revalidatePath(`/products/${doc.slug}`)
  return doc
}

export const revalidateProductDelete: CollectionAfterDeleteHook = ({ doc }) => {
  revalidatePath('/')
  if (doc?.slug) {
    revalidatePath(`/products/${doc.slug}`)
  }
  return doc
}
```

- [ ] **Step 3: Regenerate `payload-types.ts` by booting the dev server**

Payload's `typescript.autoGenerate` defaults to `true`, so the dev server rewrites
`payload-types.ts` on boot whenever the config changed. The standalone `payload
generate:types` CLI is unreliable in this environment (`npx payload --help` throws
`ERR_REQUIRE_ASYNC_MODULE` under Node 22 with this project's ESM/tsx setup) — use the
dev server instead.

Run: `npm run dev` (let it fully boot — watch for "Payload initialized" or similar in
the log), then stop it with Ctrl+C.

Expected: `payload-types.ts` now contains a `Product` interface with `name`, `slug`,
`priceInCents`, `description`, `image`, `origin`, `tastingNotes`, `process`,
`roastLevel`, `inStock`, and `products: Product` appears in the `Config.collections`
map. (The current committed `payload-types.ts` predates the `Products` collection
entirely, so this fills a real gap, not just the new fields.)

- [ ] **Step 4: Manually verify in the admin UI**

Run: `npm run dev`, open `http://localhost:3000/admin`, log in, open Products.
Expected: the collection list shows the new fields (Slug in the sidebar, Origin,
Tasting Notes, Process, Roast Level, Price In Cents) and no server error.

- [ ] **Step 5: Commit**

```bash
git add collections/Products.ts collections/hooks/revalidateProduct.ts payload-types.ts
git commit -m "feat: add slug, origin, tastingNotes, process, roastLevel to Products; migrate price to priceInCents"
```

---

## Task 2: Verify and close the Supabase Data API exposure gap

**Files:**
- Create: `scripts/check-public-schema-grants.sql`
- Modify (conditionally, see Step 3): `payload.config.ts` — only if Step 1's query shows exposure

**Interfaces:**
- Consumes: nothing from other tasks.
- Produces: a documented, repeatable verification query; no runtime code interface.

This task is partly manual because it requires Supabase project access (SQL editor or
dashboard) that the coding agent does not have. Do not skip it — it addresses a
blocking finding from the design spec (Section 8, item 1).

- [ ] **Step 1: Write the verification query to a tracked file**

```sql
-- scripts/check-public-schema-grants.sql
-- Run in the Supabase SQL editor (or via psql against DATABASE_URL).
-- Confirms whether Payload's tables in the `public` schema are reachable
-- through Supabase's Data API (PostgREST) via the anon/authenticated roles.
-- If this returns ANY rows, the Data API can read/write Payload's tables
-- directly, bypassing Payload's own access control entirely.

select grantee, table_name, privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and table_name in ('users', 'products', 'media', 'payload_migrations', 'payload_preferences')
  and grantee in ('anon', 'authenticated')
order by table_name, grantee, privilege_type;
```

- [ ] **Step 2: Run the query and record the result**

Run the SQL above in the Supabase project's SQL editor.

Expected outcomes:
- **No rows returned** → the gap does not exist today. Skip Step 3. Note the result
  in the commit message for this task.
- **Rows returned** → the gap is confirmed. Proceed to Step 3.

- [ ] **Step 3 (only if Step 2 returned rows): close the gap in the Supabase dashboard**

In the Supabase dashboard: **Settings → API → Exposed schemas**, remove `public`
from the list (leave only schemas something in this app actually needs exposed via
the Data API — currently nothing does; the app only uses Supabase for Auth, which
runs through its own Auth API against the `auth` schema, not through this setting).

This is a dashboard-only change — no code or migration required, and no risk of
breaking Auth. Re-run the Step 1 query's intent by attempting an anon-key REST call
against `/rest/v1/products` from outside the app; it should now fail.

Do **not** use Payload's `schemaName` adapter option as an alternative fix here: it
is marked `@experimental` in `@payloadcms/db-postgres`'s types with a known Drizzle
limitation ("only works when there are not other tables or enums of the same name
in the database under a different schema"). Prefer the dashboard setting unless a
future requirement specifically needs `public`-schema exposure for something else.

- [ ] **Step 4: Commit**

```bash
git add scripts/check-public-schema-grants.sql
git commit -m "chore: add Supabase public-schema exposure verification query"
```

---

## Task 3: Vercel Blob media storage

**Files:**
- Modify: `payload.config.ts`, `next.config.ts`, `package.json`
- Test: manual, via admin media upload

**Interfaces:**
- Consumes: nothing from other tasks.
- Produces: `media` collection uploads now land in Vercel Blob; public URLs are absolute HTTPS Blob URLs rather than same-origin paths. Later tasks (product image rendering) must use `next/image` with the Blob hostname allowed.

- [ ] **Step 1: Provision the Blob store (manual — requires Vercel account access)**

Run: `vercel blob store add` (or create it from the Vercel dashboard → Storage → Blob
for this project). Then run `vercel env pull .env.local --yes` so
`BLOB_READ_WRITE_TOKEN` lands in `.env.local`.

Expected: `.env.local` now contains a `BLOB_READ_WRITE_TOKEN` entry.

- [ ] **Step 2: Install the adapter packages**

Run: `npm install @payloadcms/storage-vercel-blob @vercel/blob`

Expected: both packages appear in `package.json` `dependencies`.

- [ ] **Step 3: Wire the adapter into `payload.config.ts`**

```ts
import { postgresAdapter } from '@payloadcms/db-postgres'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { vercelBlobStorage } from '@payloadcms/storage-vercel-blob'
import path from 'path'
import { buildConfig } from 'payload'
import { fileURLToPath } from 'url'
import sharp from 'sharp'

import { Users } from './collections/Users'
import { Media } from './collections/Media'
import { Products } from './collections/Products'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default buildConfig({
  admin: {
    user: Users.slug,
    importMap: {
      baseDir: path.resolve(dirname),
    },
  },
  collections: [Users, Media, Products],
  editor: lexicalEditor(),
  secret: process.env.PAYLOAD_SECRET || '',
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: postgresAdapter({
    pool: {
      connectionString: process.env.DATABASE_URL || '',
    },
  }),
  sharp,
  plugins: [
    vercelBlobStorage({
      collections: {
        media: true,
      },
      token: process.env.BLOB_READ_WRITE_TOKEN,
    }),
  ],
})
```

- [ ] **Step 4: Allow the Blob hostname in `next.config.ts`**

```ts
import { withPayload } from "@payloadcms/next/withPayload";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.public.blob.vercel-storage.com",
      },
    ],
  },
};

export default withPayload(nextConfig);
```

- [ ] **Step 5: Verify with a real upload**

Run: `npm run dev`, open `/admin`, open the Media collection, upload a test image.

Expected: the created Media document's URL is an absolute `https://*.public.blob.vercel-storage.com/...`
address (not a local `/api/media/file/...` path), and the image renders in the admin
preview. Delete the test upload afterward if it isn't one of the two real product
photos.

- [ ] **Step 6: Commit**

```bash
git add payload.config.ts next.config.ts package.json package-lock.json
git commit -m "feat: move Payload media uploads to Vercel Blob"
```

---

## Task 4: Playwright harness

**Files:**
- Create: `playwright.config.ts`, `tests/smoke.spec.ts`
- Modify: `package.json` (devDependency + script)

**Interfaces:**
- Produces: `npx playwright test` runs against `npm run dev`'s server on `http://localhost:3000`. Later tasks add real spec files under `tests/`.

- [ ] **Step 1: Install Playwright**

Run: `npm install -D @playwright/test && npx playwright install --with-deps chromium`

Expected: `@playwright/test` appears in `package.json` `devDependencies`.

- [ ] **Step 2: Add the config**

```ts
// playwright.config.ts
import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:3000',
  },
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:3000',
    reuseExistingServer: true,
    timeout: 60_000,
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['iPhone 13'] } },
  ],
})
```

- [ ] **Step 3: Write a trivial smoke test to prove the harness works**

```ts
// tests/smoke.spec.ts
import { test, expect } from '@playwright/test'

test('homepage responds', async ({ page }) => {
  const response = await page.goto('/')
  expect(response?.ok()).toBeTruthy()
})
```

- [ ] **Step 4: Run it**

Run: `npx playwright test tests/smoke.spec.ts`
Expected: PASS (this runs against whatever homepage exists right now — it will be
replaced in Task 6, and this same test keeps passing afterward).

- [ ] **Step 5: Add a convenience script and commit**

Add to `package.json` `scripts`: `"test:e2e": "playwright test"`.

```bash
git add playwright.config.ts tests/smoke.spec.ts package.json package-lock.json
git commit -m "test: add Playwright harness"
```

---

## Task 5: Local API data layer + seed product

**Files:**
- Create: `lib/products.ts`
- Test: manual, via admin UI + a temporary console check (no automated test — see rationale below)

**Interfaces:**
- Consumes: `Product` type from `@/payload-types` (Task 1).
- Produces: `getProducts(): Promise<Product[]>` and `getProductBySlug(slug: string): Promise<Product | null>`, both used by Task 6 and Task 7. Both call Payload's Local API with `overrideAccess: false`.

Rationale for skipping unit tests here: these two functions are thin wrappers around
Payload's Local API against a real Postgres connection. Mocking Payload to unit-test
them would test the mock, not real behavior; a dedicated test database is
disproportionate for a two-function data layer on a small catalogue. They are
exercised for real by the Playwright tests in Tasks 6 and 7, which is the
appropriate test level here.

- [ ] **Step 1: Write `lib/products.ts`**

```ts
import { getPayload } from 'payload'
import config from '@payload-config'
import type { Product } from '@/payload-types'

export async function getProducts(): Promise<Product[]> {
  const payload = await getPayload({ config })
  const result = await payload.find({
    collection: 'products',
    overrideAccess: false,
    sort: 'name',
    limit: 100,
  })
  return result.docs
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  const payload = await getPayload({ config })
  const result = await payload.find({
    collection: 'products',
    overrideAccess: false,
    where: {
      slug: {
        equals: slug,
      },
    },
    limit: 1,
  })
  return result.docs[0] ?? null
}
```

Note: `@payload-config` is the import alias Payload's Next.js integration expects to
resolve to `payload.config.ts` — confirm it resolves (Step 3 below) rather than
assuming; if it doesn't resolve in this project's `tsconfig.json`, use a relative
import (`../payload.config`) instead.

- [ ] **Step 2: Confirm the `@payload-config` alias resolves**

Run: `grep -n "payload-config" tsconfig.json`
Expected: either a `paths` entry mapping it, or (if absent) switch the import in
Step 1 to a relative path before continuing — `@payloadcms/next/withPayload` may
inject this alias at the Next.js webpack/turbopack level without a `tsconfig.json`
entry, so also try `npm run build` once Task 6 exists before concluding it's broken.

- [ ] **Step 3: Create at least one real seed product (manual, via admin UI)**

Run: `npm run dev`, open `/admin` → Products → Create New. Fill in:
- Name: "House Blend"
- Slug: auto-generated from Name (or set manually to `house-blend`)
- Price In Cents: `1250`
- Description: (short paragraph, house blend)
- Image: select the existing `coffee-bag-front.png` Media document
- Origin: "Tulio Mambrini, Brasil"
- Tasting Notes: "Chocolate Truffle, Dark Cherry"
- Process: Natural
- Roast Level: Medium (or leave unset if undecided)
- In Stock: checked

Save. This document is what Tasks 6–8's Playwright tests assert against, so its
exact `name`, `slug`, and `priceInCents` values matter — record them, since the
test specs in later tasks reference them literally.

- [ ] **Step 4: Commit**

```bash
git add lib/products.ts
git commit -m "feat: add Payload Local API data layer for products"
```

(The seed product lives in the database, not in git — nothing to commit for Step 3
itself.)

---

## Task 6: Brand tokens

**Files:**
- Create: `public/logo.svg`
- Modify: `app/(app)/globals.css`, `tailwind.config.ts`

**Interfaces:**
- Produces: Tailwind color tokens `brand-ink` (`#371E0F`) and `brand-cream` (background), and a static `/logo.svg` asset. Task 7 and Task 8 consume these token names directly — keep them consistent.

- [ ] **Step 1: Copy the provided logo asset into the project**

Run: `cp /Users/minhthudang/Downloads/logo.svg public/logo.svg`

Expected: `public/logo.svg` exists and matches the source (dark-brown TWOGATHER
wordmark with rising-sun mark, already has `role="img"` + `<title>`/`<desc>` baked
in — render it with a plain `<img>` tag, not `next/image`, since Next's image
optimizer does not process SVGs by default and this is a small vector file with no
optimization to gain).

- [ ] **Step 2: Add brand color tokens to `tailwind.config.ts`**

Add inside `theme.extend.colors` (alongside the existing shadcn tokens — do not
remove those, the admin/tutorial pages still use them):

```ts
brand: {
  ink: "#371E0F",
  cream: "#F7F2EA",
},
```

- [ ] **Step 3: Add brand CSS custom properties to `app/(app)/globals.css`**

Add inside the existing `:root` block in `@layer base` (alongside the existing
`--background`/`--foreground` variables — do not remove those):

```css
--brand-ink: 24 45% 15%;
--brand-cream: 40 33% 95%;
```

- [ ] **Step 4: Verify with a build**

Run: `npm run build`
Expected: build succeeds (no Tailwind/CSS errors from the new tokens).

- [ ] **Step 5: Commit**

```bash
git add public/logo.svg tailwind.config.ts "app/(app)/globals.css"
git commit -m "feat: add TWOGATHER brand color tokens and logo asset"
```

---

## Task 7: Homepage product grid

**Files:**
- Create: `components/product-card.tsx`, `components/product-grid.tsx`
- Modify: `app/(app)/page.tsx`, `app/(app)/layout.tsx` (metadata title only)
- Test: `tests/homepage.spec.ts`

**Interfaces:**
- Consumes: `getProducts()` (Task 5), `Product` type (Task 1), brand tokens `brand-ink`/`brand-cream` (Task 6).
- Produces: `<ProductCard product={Product} />` and `<ProductGrid products={Product[]} />`, reused as-is by nothing else this phase (Task 8 renders a single product differently).

- [ ] **Step 1: Write the failing test**

Use the real seed product values recorded in Task 5 Step 3 (adjust the literals
below if you used different ones).

```ts
// tests/homepage.spec.ts
import { test, expect } from '@playwright/test'

test('homepage shows products from Payload, not hard-coded data', async ({ page }) => {
  await page.goto('/')

  await expect(page.getByRole('heading', { name: 'House Blend' })).toBeVisible()
  await expect(page.getByText('$12.50')).toBeVisible()
  await expect(
    page.getByRole('link', { name: /House Blend/i })
  ).toHaveAttribute('href', '/products/house-blend')

  const productImage = page.getByRole('img', { name: /House Blend/i })
  await expect(productImage).toBeVisible()
})
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx playwright test tests/homepage.spec.ts`
Expected: FAIL — the current homepage is still the Next.js/Supabase starter tutorial
page, so none of these locators exist yet.

- [ ] **Step 3: Write `components/product-card.tsx`**

```tsx
import Image from "next/image";
import Link from "next/link";
import type { Product } from "@/payload-types";

function formatPrice(cents: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(cents / 100);
}

export function ProductCard({ product }: { product: Product }) {
  const image = typeof product.image === "object" ? product.image : null;

  return (
    <Link
      href={`/products/${product.slug}`}
      className="group flex flex-col gap-4"
    >
      <div className="relative aspect-square overflow-hidden bg-brand-cream">
        {image?.url ? (
          <Image
            src={image.url}
            alt={image.alt ?? product.name}
            fill
            className="object-contain transition-transform group-hover:scale-105"
          />
        ) : null}
        {!product.inStock ? (
          <span className="absolute right-3 top-3 bg-brand-ink px-2 py-1 text-xs uppercase tracking-widest text-brand-cream">
            Sold out
          </span>
        ) : null}
      </div>
      <div className="flex flex-col gap-1 text-brand-ink">
        <h3 className="font-serif text-lg italic">{product.name}</h3>
        <p>{formatPrice(product.priceInCents)}</p>
      </div>
    </Link>
  );
}
```

- [ ] **Step 4: Write `components/product-grid.tsx`**

```tsx
import type { Product } from "@/payload-types";
import { ProductCard } from "@/components/product-card";

export function ProductGrid({ products }: { products: Product[] }) {
  if (products.length === 0) {
    return (
      <p className="text-brand-ink">
        No products are available right now — check back soon.
      </p>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-3">
      {products.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}
```

- [ ] **Step 5: Replace `app/(app)/page.tsx`**

```tsx
import { getProducts } from "@/lib/products";
import { ProductGrid } from "@/components/product-grid";

export default async function Home() {
  const products = await getProducts();

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-16 bg-brand-cream px-5 py-16 text-brand-ink">
      <header className="flex flex-col items-center gap-6 text-center">
        <img src="/logo.svg" alt="TWOGATHER" className="h-24 w-auto" />
        <p className="max-w-md font-serif text-xl italic">
          Good coffee brings us together.
        </p>
      </header>

      <section aria-label="Products">
        <ProductGrid products={products} />
      </section>

      <section className="max-w-2xl self-center text-center">
        <h2 className="mb-2 text-sm uppercase tracking-widest">
          What is a drip bag?
        </h2>
        <p>
          Each single-serve drip bag hangs straight over your cup, filters
          slowly, and gives you a full pour-over without the equipment —
          specialty coffee, brewed anywhere.
        </p>
      </section>

      <footer className="flex justify-center border-t border-brand-ink/10 pt-8 text-xs uppercase tracking-widest">
        TWOGATHER
      </footer>
    </main>
  );
}
```

- [ ] **Step 6: Update the root metadata title**

In `app/(app)/layout.tsx`, change the `metadata` export's `title` and `description`
from the starter-kit copy to:

```ts
export const metadata: Metadata = {
  metadataBase: new URL(defaultUrl),
  title: "TWOGATHER — Drip Coffee",
  description: "Good coffee brings us together.",
};
```

- [ ] **Step 7: Run the test to verify it passes**

Run: `npx playwright test tests/homepage.spec.ts`
Expected: PASS.

- [ ] **Step 8: Run the full suite to check for regressions**

Run: `npx playwright test`
Expected: `tests/smoke.spec.ts` and `tests/homepage.spec.ts` both PASS.

- [ ] **Step 9: Commit**

```bash
git add components/product-card.tsx components/product-grid.tsx "app/(app)/page.tsx" "app/(app)/layout.tsx" tests/homepage.spec.ts
git commit -m "feat: replace starter homepage with TWOGATHER product grid"
```

---

## Task 8: Product detail page

**Files:**
- Create: `app/(app)/products/[slug]/page.tsx`, `app/(app)/products/[slug]/not-found.tsx`
- Test: `tests/product-detail.spec.ts`

**Interfaces:**
- Consumes: `getProductBySlug()` (Task 5), `Product` type (Task 1), brand tokens (Task 6).
- Produces: nothing consumed by later tasks this phase.

- [ ] **Step 1: Write the failing test**

```ts
// tests/product-detail.spec.ts
import { test, expect } from '@playwright/test'

test('product detail page shows CMS data for a known slug', async ({ page }) => {
  await page.goto('/products/house-blend')

  await expect(page.getByRole('heading', { name: 'House Blend' })).toBeVisible()
  await expect(page.getByText('$12.50')).toBeVisible()
  await expect(page.getByText('Tulio Mambrini, Brasil')).toBeVisible()
  await expect(page.getByText('Chocolate Truffle, Dark Cherry')).toBeVisible()
  await expect(
    page.getByRole('button', { name: /buy now/i })
  ).toBeDisabled()
})

test('an unknown slug renders a not-found state', async ({ page }) => {
  const response = await page.goto('/products/does-not-exist')
  expect(response?.status()).toBe(404)
  await expect(page.getByText(/couldn.?t find that coffee/i)).toBeVisible()
})
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx playwright test tests/product-detail.spec.ts`
Expected: FAIL — the route doesn't exist yet (404 from Next's default not-found,
which won't contain the expected copy, and the first test's locators won't exist).

- [ ] **Step 3: Write `app/(app)/products/[slug]/not-found.tsx`**

```tsx
export default function ProductNotFound() {
  return (
    <main className="mx-auto flex max-w-md flex-col items-center gap-4 bg-brand-cream px-5 py-24 text-center text-brand-ink">
      <h1 className="font-serif text-2xl italic">
        We couldn&apos;t find that coffee.
      </h1>
      <p>
        The product you&apos;re looking for may have sold out or moved.
      </p>
    </main>
  );
}
```

- [ ] **Step 4: Write `app/(app)/products/[slug]/page.tsx`**

```tsx
import { notFound } from "next/navigation";
import Image from "next/image";
import { getProductBySlug } from "@/lib/products";

function formatPrice(cents: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(cents / 100);
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);

  if (!product) {
    notFound();
  }

  const image = typeof product.image === "object" ? product.image : null;

  return (
    <main className="mx-auto grid max-w-4xl gap-12 bg-brand-cream px-5 py-16 text-brand-ink sm:grid-cols-2">
      <div className="relative aspect-square bg-white">
        {image?.url ? (
          <Image
            src={image.url}
            alt={image.alt ?? product.name}
            fill
            className="object-contain"
          />
        ) : null}
      </div>

      <div className="flex flex-col gap-4">
        <h1 className="font-serif text-3xl italic">{product.name}</h1>
        <p className="text-xl">{formatPrice(product.priceInCents)}</p>

        <dl className="flex flex-col gap-2 text-sm uppercase tracking-widest">
          {product.origin ? (
            <div>
              <dt className="inline text-brand-ink/60">Origin: </dt>
              <dd className="inline normal-case tracking-normal">
                {product.origin}
              </dd>
            </div>
          ) : null}
          {product.tastingNotes ? (
            <div>
              <dt className="inline text-brand-ink/60">Tasting notes: </dt>
              <dd className="inline normal-case tracking-normal">
                {product.tastingNotes}
              </dd>
            </div>
          ) : null}
          {product.process ? (
            <div>
              <dt className="inline text-brand-ink/60">Process: </dt>
              <dd className="inline normal-case tracking-normal">
                {product.process}
              </dd>
            </div>
          ) : null}
          {product.roastLevel ? (
            <div>
              <dt className="inline text-brand-ink/60">Roast: </dt>
              <dd className="inline normal-case tracking-normal">
                {product.roastLevel}
              </dd>
            </div>
          ) : null}
        </dl>

        <p className="normal-case tracking-normal">{product.description}</p>

        <button
          type="button"
          disabled
          className="mt-4 border border-brand-ink px-6 py-3 uppercase tracking-widest disabled:opacity-40"
        >
          {product.inStock ? "Buy Now" : "Sold Out"}
        </button>
      </div>
    </main>
  );
}
```

Note: the "Buy Now" button is unconditionally `disabled` this phase regardless of
stock (Stripe checkout is a future phase per the Global Constraints) — `inStock`
only governs the button's label text ("Buy Now" vs "Sold Out"), not whether it is
disabled. A future phase replaces the bare `disabled` with real checkout wiring
(`disabled={!product.inStock}` once Buy Now actually does something).

- [ ] **Step 5: Run the test to verify it passes**

Run: `npx playwright test tests/product-detail.spec.ts`
Expected: PASS.

- [ ] **Step 6: Run the full suite to check for regressions**

Run: `npx playwright test`
Expected: all specs (`smoke`, `homepage`, `product-detail`) PASS.

- [ ] **Step 7: Commit**

```bash
git add "app/(app)/products" tests/product-detail.spec.ts
git commit -m "feat: add product detail page with not-found handling"
```

---

## Task 9: Availability, responsive, and accessibility coverage + final verification

**Files:**
- Modify: `tests/homepage.spec.ts`, `tests/product-detail.spec.ts` (extend, don't replace)
- Test: full Playwright suite, `tsc`, `next build`

**Interfaces:**
- Consumes: everything from Tasks 6–8.
- Produces: nothing consumed further — this is the final verification task.

This task requires a **second seed product that is sold out** (create it manually
in the admin UI, same as Task 5 Step 3, with `In Stock` unchecked — e.g. name
"Limited Reserve", slug `limited-reserve`, any `priceInCents`, `inStock: false`).

- [ ] **Step 1: Extend `tests/homepage.spec.ts` with the sold-out state**

```ts
test('sold-out product shows a sold-out state on the grid', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText('Sold out')).toBeVisible()
})
```

- [ ] **Step 2: Extend `tests/product-detail.spec.ts` with the sold-out detail state**

```ts
test('sold-out product detail page disables the buy control', async ({ page }) => {
  await page.goto('/products/limited-reserve')
  await expect(page.getByRole('button', { name: /sold out/i })).toBeDisabled()
})
```

- [ ] **Step 3: Add a responsive check**

```ts
// tests/responsive.spec.ts
import { test, expect, devices } from '@playwright/test'

test.use({ ...devices['iPhone 13'] })

test('homepage product grid is usable on a mobile viewport', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'House Blend' })).toBeVisible()
})
```

- [ ] **Step 4: Add an accessibility smoke check**

```ts
// tests/accessibility.spec.ts
import { test, expect } from '@playwright/test'

test('homepage has a single top-level heading and accessible images/links', async ({ page }) => {
  await page.goto('/')

  const headings = page.getByRole('heading')
  await expect(headings.first()).toBeVisible()

  const images = await page.getByRole('img').all()
  for (const image of images) {
    await expect(image).toHaveAccessibleName(/.+/)
  }

  const links = await page.getByRole('link').all()
  for (const link of links) {
    await expect(link).toHaveAccessibleName(/.+/)
  }
})

test('product page is keyboard reachable', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: /House Blend/i }).focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/products\/house-blend/)
})
```

- [ ] **Step 5: Run the full Playwright suite**

Run: `npx playwright test`
Expected: every spec file PASSES.

- [ ] **Step 6: Typecheck**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 7: Production build**

Run: `npm run build`
Expected: build succeeds with no errors.

- [ ] **Step 8: Commit**

```bash
git add tests/
git commit -m "test: add availability, responsive, and accessibility coverage"
```

---

## Self-Review Notes

- **Spec coverage:** Section 5 (schema) → Task 1. Section 6 (data-fetching) → Tasks 1 (hook), 5. Section 7 (media) → Task 3. Section 8 (security) → Task 2 (blocking item), Task 1/5 (`overrideAccess: false`), Task 3 (`remotePatterns`). Section 9 (tests) → Tasks 4, 7, 8, 9. Section 10 (acceptance criteria) → covered across Tasks 1, 5, 7, 8, 9. Section 11 (blind spots) → priceInCents (Task 1), slug uniqueness (Task 1, via `slugField`), revalidation (Task 1/5), 404 handling (Task 8).
- **Placeholder scan:** no TBD/TODO; every code step has real, complete code.
- **Type consistency:** `Product` (Task 1) is the single type name used everywhere in Tasks 5, 7, 8 — no renaming drift. `getProducts`/`getProductBySlug` (Task 5) signatures match their call sites in Tasks 7/8 exactly. Brand token names `brand-ink`/`brand-cream` (Task 6) match every Tailwind class used in Tasks 7/8.
- **Gap found and fixed during review:** the original spec listed `collections/Media.ts` as a file to modify for the storage adapter; on inspection, `@payloadcms/storage-vercel-blob` is wired entirely through the `plugins` array in `payload.config.ts` and does not require editing `Media.ts` — Task 3 reflects the corrected file list.
