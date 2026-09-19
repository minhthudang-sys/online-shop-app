# Stripe Checkout + Webhook Orders Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A customer can press Buy Now, pay through Stripe Checkout (sandbox), and a signature-verified webhook creates exactly one `paid` order that the owner sees in the Payload admin.

**Architecture:** The Buy Now button is a `<form>` bound to a Server Action that receives only a `productId`, re-reads the product from Payload, and creates a Stripe Checkout Session using the stored `priceInCents`. `POST /api/stripe/webhook` verifies the Stripe signature over the raw body and idempotently inserts into a new `orders` Payload collection (unique `stripeSessionId` is the guarantee). The success page is static and never reads or claims order state.

**Tech Stack:** Next.js 16.3.4 App Router (Server Actions, Route Handlers, `proxy.ts`), Payload CMS 3.88 (Postgres/Supabase), `stripe` 22.x, Playwright (only test runner), `pg` (already installed transitively; used by tests to read `orders`).

**Spec:** `docs/superpowers/specs/2026-09-19-stripe-checkout-design.md` (read it first; this plan implements it).

## Global Constraints

- **Base:** branch from `storefront-phase2` at `72bcc34` (Phase 2 is not on `master`). Phase 2 must not be modified except the files this plan names.
- **Next.js 16 differs from older versions.** Docs are in `node_modules/next/dist/docs/`. The file is `proxy.ts` (not `middleware.ts`).
- **The browser sends only `productId`.** No price, name, quantity or currency is ever read from the form. Quantity is fixed at 1.
- **Currency is USD everywhere** via one shared constant (`CURRENCY` in `lib/format.ts`), so display and charge cannot diverge.
- **A paid order exists only because a signature-verified webhook said so.** The success page reads no query params and no database and never says "confirmed" or "paid".
- **Webhook reads the raw body with `request.text()`**, never `request.json()`.
- **Orders access:** `read` and `delete` = authenticated Payload user; `create` and `update` = `() => false`; all fields `admin.readOnly`. The webhook is the only writer, via the Local API with `overrideAccess: true`, with a code comment saying that is intentional.
- **Storefront reads keep `overrideAccess: false`** (Phase 2 rule).
- **Env vars are server-only, never `NEXT_PUBLIC_`:** `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `SITE_URL`.
- **Only Playwright** is the test runner. Do not add Jest/Vitest.
- **Never `git add -A` or `git add .`.** The worktree has an untracked `dev.log`. Add files by explicit path.
- **Never print secret values.** When checking `.env.local`, show only names, prefixes and lengths.
- **Database changes need human approval before they run.** The Supabase DB is shared by dev and tests. Tests only ever touch `orders` rows whose `stripe_session_id` starts with `cs_test_e2e_`.
- **Commit trailers.** End every commit message with these two lines:
  ```
  Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_01UCBrwkGRsrp6qeihLrdKMg
  ```

## Verified facts this plan relies on

- DB ids are `integer` (`serial`); `payload-types.ts` currently says `id: string` (stale). Payload regenerates that file on dev-server start (`typescript.autoGenerate` default). The CLI `payload generate:types` crashes on this Node (`ERR_REQUIRE_ASYNC_MODULE`), so do not use it.
- Phase 2 changed the schema by a **hand-written SQL script run in the Supabase SQL editor**, because Payload's dev-mode push is an interactive wizard. `orders` follows the same approach.
- The Supabase Data API exposes only `graphql_public` (verified: `Accept-Profile: public` returns `PGRST106`). `anon`/`authenticated` nevertheless hold full grants on `public.*` and RLS is off, and new `public` tables inherit those grants. So `orders` gets RLS + revoked grants as defence in depth.
- Payload turns a Postgres unique violation into a `ValidationError` whose `data.errors[].path` is the field name, or falls back to the raw column name (`stripe_session_id`). The duplicate check accepts both.
- `Stripe.webhooks.generateTestHeaderString({ payload, secret })` is a static helper (no client, no network).
- `tsc --noEmit` passes cleanly on `72bcc34` (baseline).
- Only `tests/product-detail.spec.ts:13-14` asserts the old permanently-disabled Buy Now button.

## File Structure

| File | Responsibility |
|---|---|
| `collections/Orders.ts` (create) | `orders` collection: fields, read-only admin, access rules |
| `scripts/2026-09-19-create-orders-table.sql` (create) | Hand-run migration: table, unique index, admin link column, RLS/revokes |
| `payload.config.ts` (modify) | Register `Orders` |
| `payload-types.ts` (auto-regenerated) | New `Order` type; ids flip to `number` |
| `lib/stripe.ts` (create) | The one shared Stripe client (server-only) |
| `lib/orders.ts` (create) | `recordPaidOrder(session)`: validation, idempotent insert |
| `app/(app)/api/stripe/webhook/route.ts` (create) | HTTP edge: raw body, signature verification, dispatch |
| `lib/format.ts` (modify) | Export `CURRENCY` constant |
| `lib/products.ts` (modify) | Add `getProductById` |
| `app/(app)/products/[slug]/actions.ts` (create) | `buyNow` Server Action |
| `app/(app)/products/[slug]/page.tsx` (modify) | Buy Now `<form>` |
| `app/(app)/checkout/success/page.tsx` (create) | Neutral thank-you page |
| `proxy.ts` (modify) | Exempt `/checkout` from Supabase login redirect |
| `playwright.config.ts` (modify) | Load `.env.local` into the test process |
| `tests/helpers/orders-db.ts`, `tests/helpers/stripe-events.ts` (create) | Test helpers |
| `tests/orders-access.spec.ts`, `tests/webhook.spec.ts`, `tests/checkout.spec.ts` (create) | Tests |
| `tests/product-detail.spec.ts` (modify) | Buy Now is now enabled |

---

### Task 1: `orders` collection, migration and access control

**Files:**
- Create: `collections/Orders.ts`, `scripts/2026-09-19-create-orders-table.sql`, `tests/orders-access.spec.ts`
- Modify: `payload.config.ts:11,22` (import + register), `payload-types.ts` (auto-regenerated)

**Interfaces:**
- Consumes: nothing from earlier tasks.
- Produces: Payload collection slug `'orders'` with fields `stripeSessionId` (text, unique), `status` (`'paid'`), `productId` (text), `productName` (text), `quantity` (number), `amountTotal` (number, cents), `currency` (text), `customerEmail` (email, optional); the `Order` type in `payload-types.ts`; Postgres table `public.orders` with columns `stripe_session_id, status, product_id, product_name, quantity, amount_total, currency, customer_email, created_at, updated_at`.

- [ ] **Step 1: Prepare the environment**

Create the execution worktree (superpowers:using-git-worktrees) on a new branch `checkout-phase3` from `storefront-phase2`, then, from the new worktree root, copy env vars without printing them:

```bash
cp ../storefront-phase2/.env.local .env.local
grep -E '^(STRIPE_SECRET_KEY|STRIPE_WEBHOOK_SECRET|SITE_URL)=' ../../.env.local >> .env.local
npm install
```

Verify (masked):

```bash
grep -o -E '^[A-Za-z_]+' .env.local | sort | tr '\n' ' '
```

Expected names include: `BLOB_READ_WRITE_TOKEN DATABASE_URL NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY NEXT_PUBLIC_SUPABASE_URL PAYLOAD_SECRET SITE_URL STRIPE_SECRET_KEY STRIPE_WEBHOOK_SECRET VERCEL_OIDC_TOKEN`.

- [ ] **Step 2: Write the failing access-control test**

Create `tests/orders-access.spec.ts`:

```ts
import { test, expect } from '@playwright/test'

test('anonymous users cannot read orders', async ({ request }) => {
  const response = await request.get('/api/orders')
  expect([401, 403]).toContain(response.status())
})

test('anonymous users cannot create orders', async ({ request }) => {
  const response = await request.post('/api/orders', {
    data: {
      stripeSessionId: 'cs_test_e2e_anon_attempt',
      productId: '4',
      productName: 'Attempt',
      quantity: 1,
      amountTotal: 1,
      currency: 'usd',
    },
  })
  expect([401, 403]).toContain(response.status())
})
```

- [ ] **Step 3: Run it to verify it fails**

Run: `npx playwright test tests/orders-access.spec.ts --project=chromium`
Expected: FAIL. `/api/orders` does not exist yet, so Payload's catch-all answers 404 (not 401/403). (Playwright starts `npm run dev` itself.)

- [ ] **Step 4: Create the collection**

Create `collections/Orders.ts`:

```ts
import type { CollectionConfig } from 'payload'

const readOnly = { readOnly: true }

export const Orders: CollectionConfig = {
  slug: 'orders',
  admin: {
    useAsTitle: 'stripeSessionId',
    defaultColumns: [
      'stripeSessionId',
      'productName',
      'amountTotal',
      'customerEmail',
      'createdAt',
    ],
  },
  // Orders are written only by the signature-verified Stripe webhook, which
  // uses the Local API with overrideAccess: true. Nobody can create or edit
  // an order through the REST/GraphQL API or the admin UI.
  access: {
    read: ({ req }) => Boolean(req.user),
    create: () => false,
    update: () => false,
    delete: ({ req }) => Boolean(req.user),
  },
  fields: [
    {
      name: 'stripeSessionId',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      admin: readOnly,
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'paid',
      options: [{ label: 'Paid', value: 'paid' }],
      admin: readOnly,
    },
    { name: 'productId', type: 'text', required: true, admin: readOnly },
    { name: 'productName', type: 'text', required: true, admin: readOnly },
    { name: 'quantity', type: 'number', required: true, admin: readOnly },
    {
      name: 'amountTotal',
      type: 'number',
      required: true,
      admin: { readOnly: true, description: 'Cents, as charged by Stripe' },
    },
    { name: 'currency', type: 'text', required: true, admin: readOnly },
    { name: 'customerEmail', type: 'email', admin: readOnly },
  ],
}
```

- [ ] **Step 5: Register it in `payload.config.ts`**

Add below the `Products` import (line 11):

```ts
import { Orders } from './collections/Orders'
```

Change line 22 to:

```ts
  collections: [Users, Media, Products, Orders],
```

- [ ] **Step 6: Write the migration script**

Create `scripts/2026-09-19-create-orders-table.sql`:

```sql
-- Phase 3: orders table for collections/Orders.ts.
-- Run manually in the Supabase Studio SQL Editor BEFORE starting the dev
-- server with the Orders collection registered (same approach as the Phase 2
-- products migration: Payload's dev push is an interactive wizard).
-- Types/index names mirror what Payload/Drizzle generate for products.

create type public.enum_orders_status as enum ('paid');

create table public.orders (
  id serial primary key,
  stripe_session_id varchar not null,
  status public.enum_orders_status not null default 'paid',
  product_id varchar not null,
  product_name varchar not null,
  quantity numeric not null,
  amount_total numeric not null,
  currency varchar not null,
  customer_email varchar,
  updated_at timestamp(3) with time zone not null default now(),
  created_at timestamp(3) with time zone not null default now()
);

-- Idempotency key: at most one order per Stripe Checkout Session.
create unique index orders_stripe_session_id_idx on public.orders (stripe_session_id);
create index orders_updated_at_idx on public.orders (updated_at);
create index orders_created_at_idx on public.orders (created_at);

-- Payload's admin tracks open documents per collection here; without this
-- column, opening an order in /admin errors.
alter table public.payload_locked_documents_rels add column orders_id integer;
alter table public.payload_locked_documents_rels
  add constraint payload_locked_documents_rels_orders_fk
  foreign key (orders_id) references public.orders (id) on delete cascade;
create index payload_locked_documents_rels_orders_id_idx
  on public.payload_locked_documents_rels (orders_id);

-- Defence in depth. The Supabase Data API currently exposes only
-- graphql_public, but new public tables inherit full grants for
-- anon/authenticated and the customer emails here must never be reachable
-- with the public anon key even if that setting changes. Payload connects as
-- the table owner, which bypasses RLS, so it is unaffected.
alter table public.orders enable row level security;
revoke all on public.orders from anon, authenticated;
revoke all on sequence public.orders_id_seq from anon, authenticated;
```

- [ ] **Step 7: Apply the migration (human approval required)**

Ask the human to approve, then run the script in the Supabase SQL editor (or `psql "$DATABASE_URL" -f scripts/2026-09-19-create-orders-table.sql` if `psql` is installed). Verify with this query; expected result is one row: `rls = true`, `anon_select = false`, `auth_insert = false`:

```sql
select c.relrowsecurity as rls,
       has_table_privilege('anon', 'public.orders', 'SELECT') as anon_select,
       has_table_privilege('authenticated', 'public.orders', 'INSERT') as auth_insert
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname = 'orders';
```

- [ ] **Step 8: Start the dev server and watch for push prompts**

Run `npm run dev` in the background with its output going to a log file **outside the repo** (for example the session scratchpad directory), so no log file lands in the working tree. After ~15 s, read the log.

Expected: a normal "Ready" line and **no** interactive drizzle prompt (e.g. "is orders table created or renamed", or any "data loss" warning). **If a prompt or warning appears, do not answer it.** Stop, report the exact text, and compare the live table to the SQL above (a type/default mismatch is the likely cause).

- [ ] **Step 9: Run the access tests to verify they pass**

Run: `npx playwright test tests/orders-access.spec.ts --project=chromium`
Expected: 2 passed.

- [ ] **Step 10: Review the regenerated types and typecheck**

```bash
git diff payload-types.ts
npx tsc --noEmit
```

Expected: an added `Order` interface, `orders` in the config collections map, and `id: string` → `id: number` on `User`/`Media`/`Product` (matches the integer DB ids). `tsc` must pass. If `tsc` reports errors caused by the id type flip, fix them minimally at the error site; if the diff is otherwise large or surprising, stop and report.

- [ ] **Step 11: Commit**

```bash
git add collections/Orders.ts payload.config.ts payload-types.ts scripts/2026-09-19-create-orders-table.sql tests/orders-access.spec.ts
git commit -m "feat: add orders collection and migration" -m "Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01UCBrwkGRsrp6qeihLrdKMg"
```

---

### Task 2: Stripe webhook that idempotently creates orders

**Files:**
- Create: `lib/stripe.ts`, `lib/orders.ts`, `app/(app)/api/stripe/webhook/route.ts`, `tests/helpers/orders-db.ts`, `tests/helpers/stripe-events.ts`, `tests/webhook.spec.ts`
- Modify: `package.json` (add `stripe`), `playwright.config.ts`

**Interfaces:**
- Consumes: the `orders` collection and table from Task 1 (`Order` type; column names above).
- Produces:
  - `lib/stripe.ts`: `export const stripe: Stripe` (throws at import if `STRIPE_SECRET_KEY` is unset).
  - `lib/orders.ts`: `export type RecordResult = 'created' | 'duplicate' | 'ignored'`; `export async function recordPaidOrder(session: Stripe.Checkout.Session): Promise<RecordResult>`.
  - Route `POST /api/stripe/webhook` responding `{ received: true, result: RecordResult }` (200), `{ error }` (400 bad/missing signature), `{ error }` (500 unexpected failure).
  - Test helpers: `newSessionId(): string`, `buildCheckoutCompletedEvent(overrides?): object`, `signedRequest(event, opts?): { data: string; headers: Record<string, string> }` in `tests/helpers/stripe-events.ts`; `countOrders(sessionId): Promise<number>`, `getOrder(sessionId): Promise<Row | undefined>`, `deleteOrders(sessionIds: string[]): Promise<void>` in `tests/helpers/orders-db.ts`.

- [ ] **Step 1: Let Playwright see `.env.local`**

The test process needs `DATABASE_URL` and `STRIPE_WEBHOOK_SECRET`. Replace `playwright.config.ts` with:

```ts
import { defineConfig, devices } from '@playwright/test'
import { loadEnvConfig } from '@next/env'

// Playwright does not read .env.local on its own; the tests need DATABASE_URL
// (to inspect orders) and STRIPE_WEBHOOK_SECRET (to sign test webhooks).
loadEnvConfig(process.cwd())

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

- [ ] **Step 2: Install the Stripe SDK**

Run: `npm install stripe`
Expected: `stripe` (22.x) added to `dependencies` in `package.json`.

- [ ] **Step 3: Write the test helpers**

Create `tests/helpers/orders-db.ts`:

```ts
import { Client } from 'pg'

// Reads/cleans `orders` rows directly, bypassing Payload. Only ever used with
// test session ids that start with cs_test_e2e_.
async function withClient<T>(fn: (client: Client) => Promise<T>): Promise<T> {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
  })
  await client.connect()
  try {
    return await fn(client)
  } finally {
    await client.end()
  }
}

export async function countOrders(sessionId: string): Promise<number> {
  return withClient(async (client) => {
    const result = await client.query(
      'select count(*)::int as n from public.orders where stripe_session_id = $1',
      [sessionId],
    )
    return result.rows[0].n as number
  })
}

export async function getOrder(sessionId: string) {
  return withClient(async (client) => {
    const result = await client.query(
      'select * from public.orders where stripe_session_id = $1',
      [sessionId],
    )
    return result.rows[0] as
      | {
          stripe_session_id: string
          status: string
          product_id: string
          product_name: string
          quantity: string
          amount_total: string
          currency: string
          customer_email: string | null
        }
      | undefined
  })
}

export async function deleteOrders(sessionIds: string[]): Promise<void> {
  if (sessionIds.length === 0) return
  await withClient((client) =>
    client.query(
      "delete from public.orders where stripe_session_id = any($1) and stripe_session_id like 'cs\\_test\\_e2e\\_%'",
      [sessionIds],
    ),
  )
}
```

Create `tests/helpers/stripe-events.ts`:

```ts
import { randomUUID } from 'node:crypto'
import Stripe from 'stripe'

export function newSessionId(): string {
  return `cs_test_e2e_${randomUUID().replace(/-/g, '')}`
}

type Overrides = {
  id?: string
  type?: string
  payment_status?: 'paid' | 'unpaid'
  amount_total?: number
  currency?: string
  email?: string | null
  metadata?: Record<string, string>
}

export function buildCheckoutCompletedEvent(overrides: Overrides = {}) {
  return {
    id: `evt_test_e2e_${randomUUID().replace(/-/g, '')}`,
    object: 'event',
    type: overrides.type ?? 'checkout.session.completed',
    data: {
      object: {
        id: overrides.id ?? newSessionId(),
        object: 'checkout.session',
        payment_status: overrides.payment_status ?? 'paid',
        amount_total: overrides.amount_total ?? 1490,
        currency: overrides.currency ?? 'usd',
        customer_details: {
          email: overrides.email === undefined ? 'buyer@example.com' : overrides.email,
        },
        metadata: overrides.metadata ?? {
          productId: '4',
          productName: 'House Blend — Drip Coffee',
        },
      },
    },
  }
}

// Signs the exact bytes that get sent, the way Stripe does.
export function signedRequest(event: object, opts: { secret?: string } = {}) {
  const secret = opts.secret ?? process.env.STRIPE_WEBHOOK_SECRET
  if (!secret) throw new Error('STRIPE_WEBHOOK_SECRET is not set')
  const payload = JSON.stringify(event)
  const signature = Stripe.webhooks.generateTestHeaderString({ payload, secret })
  return {
    data: payload,
    headers: {
      'content-type': 'application/json',
      'stripe-signature': signature,
    },
  }
}
```

- [ ] **Step 4: Write the failing webhook tests**

Create `tests/webhook.spec.ts`:

```ts
import { test, expect } from '@playwright/test'
import { countOrders, deleteOrders, getOrder } from './helpers/orders-db'
import {
  buildCheckoutCompletedEvent,
  newSessionId,
  signedRequest,
} from './helpers/stripe-events'

const URL = '/api/stripe/webhook'
const createdIds: string[] = []

function track(id: string) {
  createdIds.push(id)
  return id
}

test.afterEach(async () => {
  await deleteOrders(createdIds.splice(0))
})

test('the webhook route is reachable (not swallowed by Payload catch-all)', async ({ request }) => {
  // Next answers 405 for a method the route does not export; Payload's
  // catch-all would answer 404.
  const response = await request.get(URL)
  expect(response.status()).toBe(405)
})

test('a request without a signature is rejected and creates nothing', async ({ request }) => {
  const id = track(newSessionId())
  const { data } = signedRequest(buildCheckoutCompletedEvent({ id }))
  const response = await request.post(URL, {
    data,
    headers: { 'content-type': 'application/json' },
  })
  expect(response.status()).toBe(400)
  expect(await countOrders(id)).toBe(0)
})

test('a request signed with the wrong secret is rejected and creates nothing', async ({ request }) => {
  const id = track(newSessionId())
  const response = await request.post(
    URL,
    signedRequest(buildCheckoutCompletedEvent({ id }), { secret: 'whsec_wrong' }),
  )
  expect(response.status()).toBe(400)
  expect(await countOrders(id)).toBe(0)
})

test('a verified paid checkout.session.completed creates one paid order', async ({ request }) => {
  const id = track(newSessionId())
  const response = await request.post(
    URL,
    signedRequest(buildCheckoutCompletedEvent({ id })),
  )
  expect(response.status()).toBe(200)
  expect((await response.json()).result).toBe('created')

  const order = await getOrder(id)
  expect(order).toBeDefined()
  expect(order?.status).toBe('paid')
  expect(order?.product_id).toBe('4')
  expect(order?.product_name).toBe('House Blend — Drip Coffee')
  expect(Number(order?.quantity)).toBe(1)
  expect(Number(order?.amount_total)).toBe(1490)
  expect(order?.currency).toBe('usd')
  expect(order?.customer_email).toBe('buyer@example.com')
})

test('the same event delivered twice creates exactly one order', async ({ request }) => {
  const id = track(newSessionId())
  const event = buildCheckoutCompletedEvent({ id })

  const first = await request.post(URL, signedRequest(event))
  const second = await request.post(URL, signedRequest(event))

  expect(first.status()).toBe(200)
  expect(second.status()).toBe(200)
  expect((await first.json()).result).toBe('created')
  expect((await second.json()).result).toBe('duplicate')
  expect(await countOrders(id)).toBe(1)
})

test('concurrent deliveries of the same event still create exactly one order', async ({ request }) => {
  const id = track(newSessionId())
  const event = buildCheckoutCompletedEvent({ id })

  const responses = await Promise.all(
    Array.from({ length: 5 }, () => request.post(URL, signedRequest(event))),
  )

  for (const response of responses) expect(response.status()).toBe(200)
  expect(await countOrders(id)).toBe(1)
})

test('an unpaid session is acknowledged but creates no order', async ({ request }) => {
  const id = track(newSessionId())
  const response = await request.post(
    URL,
    signedRequest(buildCheckoutCompletedEvent({ id, payment_status: 'unpaid' })),
  )
  expect(response.status()).toBe(200)
  expect((await response.json()).result).toBe('ignored')
  expect(await countOrders(id)).toBe(0)
})

test('a session without our product metadata is acknowledged but creates no order', async ({ request }) => {
  const id = track(newSessionId())
  const response = await request.post(
    URL,
    signedRequest(buildCheckoutCompletedEvent({ id, metadata: {} })),
  )
  expect(response.status()).toBe(200)
  expect((await response.json()).result).toBe('ignored')
  expect(await countOrders(id)).toBe(0)
})

test('an unrelated event type is acknowledged but creates no order', async ({ request }) => {
  const id = track(newSessionId())
  const response = await request.post(
    URL,
    signedRequest(buildCheckoutCompletedEvent({ id, type: 'payment_intent.created' })),
  )
  expect(response.status()).toBe(200)
  expect(await countOrders(id)).toBe(0)
})
```

- [ ] **Step 5: Run the tests to verify they fail**

Run: `npx playwright test tests/webhook.spec.ts --project=chromium`
Expected: FAIL. The route does not exist, so Payload's catch-all answers 404 (the reachability test expects 405; the others expect 400/200).

- [ ] **Step 6: Create the Stripe client**

Create `lib/stripe.ts`:

```ts
import Stripe from 'stripe'

const secretKey = process.env.STRIPE_SECRET_KEY
if (!secretKey) {
  throw new Error('STRIPE_SECRET_KEY is not set')
}

// Server-only. Import this from server code (Server Actions, Route
// Handlers) and never from a client component.
export const stripe = new Stripe(secretKey)
```

- [ ] **Step 7: Create the order recorder**

Create `lib/orders.ts`:

```ts
import { getPayload, ValidationError } from 'payload'
import config from '@payload-config'
import type Stripe from 'stripe'

export type RecordResult = 'created' | 'duplicate' | 'ignored'

// Payload reports a unique-index violation as a ValidationError whose path is
// the field name, or the raw column name when it cannot map the constraint.
function isDuplicateSessionError(error: unknown): boolean {
  return (
    error instanceof ValidationError &&
    (error.data?.errors ?? []).some(
      (e) => e.path === 'stripeSessionId' || e.path === 'stripe_session_id',
    )
  )
}

export async function recordPaidOrder(
  session: Stripe.Checkout.Session,
): Promise<RecordResult> {
  if (session.payment_status !== 'paid') return 'ignored'

  const productId = session.metadata?.productId
  const productName = session.metadata?.productName
  if (
    !productId ||
    !productName ||
    session.amount_total == null ||
    !session.currency
  ) {
    console.warn('Ignoring checkout session without our order metadata', session.id)
    return 'ignored'
  }

  const payload = await getPayload({ config })

  // overrideAccess: true is intentional. The orders collection denies every
  // API/UI create; this signature-verified webhook is its only writer.
  const existing = await payload.find({
    collection: 'orders',
    where: { stripeSessionId: { equals: session.id } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  if (existing.totalDocs > 0) return 'duplicate'

  try {
    await payload.create({
      collection: 'orders',
      overrideAccess: true,
      data: {
        stripeSessionId: session.id,
        status: 'paid',
        productId,
        productName,
        quantity: 1,
        amountTotal: session.amount_total,
        currency: session.currency,
        customerEmail: session.customer_details?.email ?? undefined,
      },
    })
    return 'created'
  } catch (error) {
    // The unique index is the real guarantee. Two racing deliveries can both
    // pass the check above; the loser lands here and is a harmless duplicate.
    if (isDuplicateSessionError(error)) return 'duplicate'
    throw error
  }
}
```

- [ ] **Step 8: Create the webhook route**

Create `app/(app)/api/stripe/webhook/route.ts`:

```ts
import { NextResponse } from 'next/server'
import type Stripe from 'stripe'
import { stripe } from '@/lib/stripe'
import { recordPaidOrder } from '@/lib/orders'

export async function POST(request: Request) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET
  if (!webhookSecret) {
    console.error('STRIPE_WEBHOOK_SECRET is not set')
    return NextResponse.json({ error: 'Webhook not configured' }, { status: 500 })
  }

  const signature = request.headers.get('stripe-signature')
  if (!signature) {
    return NextResponse.json({ error: 'Missing Stripe-Signature header' }, { status: 400 })
  }

  // Signature verification needs the exact bytes Stripe sent, so read the raw
  // text body. Never request.json().
  const body = await request.text()

  let event: Stripe.Event
  try {
    event = stripe.webhooks.constructEvent(body, signature, webhookSecret)
  } catch {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
  }

  if (event.type !== 'checkout.session.completed') {
    return NextResponse.json({ received: true, result: 'ignored' })
  }

  try {
    const result = await recordPaidOrder(event.data.object)
    return NextResponse.json({ received: true, result })
  } catch (error) {
    // 500 makes Stripe retry, which is right for transient failures.
    console.error('Failed to record order for event', event.id, error)
    return NextResponse.json({ error: 'Failed to record order' }, { status: 500 })
  }
}
```

- [ ] **Step 9: Run the tests to verify they pass**

Restart the dev server first so it picks up the new `stripe` dependency and env (stop the background `npm run dev` from Task 1 Step 8 and start it again), then:

Run: `npx playwright test tests/webhook.spec.ts`
Expected: all tests pass in both the `chromium` and `mobile` projects (9 tests × 2). If the concurrency test shows two rows, the unique index is missing: re-check Task 1 Step 7 (`\d public.orders` should list `orders_stripe_session_id_idx` as UNIQUE).

- [ ] **Step 10: Typecheck and commit**

```bash
npx tsc --noEmit
git add lib/stripe.ts lib/orders.ts "app/(app)/api/stripe/webhook/route.ts" tests/helpers/orders-db.ts tests/helpers/stripe-events.ts tests/webhook.spec.ts playwright.config.ts package.json package-lock.json
git commit -m "feat: add Stripe webhook creating idempotent paid orders" -m "Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01UCBrwkGRsrp6qeihLrdKMg"
```

---

### Task 3: Buy Now Server Action, success page and proxy exemption

**Files:**
- Create: `app/(app)/products/[slug]/actions.ts`, `app/(app)/checkout/success/page.tsx`, `tests/checkout.spec.ts`
- Modify: `lib/format.ts`, `lib/products.ts`, `app/(app)/products/[slug]/page.tsx:95-101`, `proxy.ts:19`, `tests/product-detail.spec.ts:12-14`

**Interfaces:**
- Consumes: `stripe` from `@/lib/stripe`; `countOrders`, `newSessionId` helpers from Task 2; the `getProductBySlug` conventions in `lib/products.ts`.
- Produces: `export const CURRENCY = "USD"` in `lib/format.ts`; `export async function getProductById(id: number): Promise<Product | null>` in `lib/products.ts`; `export async function buyNow(formData: FormData): Promise<void>` in `app/(app)/products/[slug]/actions.ts`; route `/checkout/success`.

- [ ] **Step 1: Update the existing test that assumes a disabled button**

In `tests/product-detail.spec.ts`, replace lines 12-14:

```ts
  await expect(
    page.getByRole('button', { name: /buy now/i })
  ).toBeDisabled()
```

with:

```ts
  await expect(
    page.getByRole('button', { name: /buy now/i })
  ).toBeEnabled()
```

- [ ] **Step 2: Write the failing checkout tests**

Create `tests/checkout.spec.ts`:

```ts
import { test, expect } from '@playwright/test'
import { countOrders } from './helpers/orders-db'
import { newSessionId } from './helpers/stripe-events'

// These tests create real Checkout Sessions in the Stripe sandbox, so they
// need network access and the sandbox STRIPE_SECRET_KEY.
const IN_STOCK = '/products/house-blend--drip-coffee' // $14.90
const SOLD_OUT = '/products/testing-sold-out-product'

test('Buy Now on an in-stock product opens Stripe Checkout', async ({ page }) => {
  await page.goto(IN_STOCK)
  await page.getByRole('button', { name: /buy now/i }).click()
  await page.waitForURL(/checkout\.stripe\.com/, { timeout: 30_000 })
  await expect(page.getByText('$14.90').first()).toBeVisible()
})

test('a browser-supplied price is ignored', async ({ page }) => {
  await page.goto(IN_STOCK)
  await page.locator('form').filter({ has: page.getByRole('button', { name: /buy now/i }) }).evaluate((form) => {
    for (const [name, value] of [['price', '1'], ['unit_amount', '1'], ['priceInCents', '1']]) {
      const input = document.createElement('input')
      input.type = 'hidden'
      input.name = name
      input.value = value
      form.appendChild(input)
    }
  })
  await page.getByRole('button', { name: /buy now/i }).click()
  await page.waitForURL(/checkout\.stripe\.com/, { timeout: 30_000 })
  await expect(page.getByText('$14.90').first()).toBeVisible()
  await expect(page.getByText('$0.01')).toHaveCount(0)
})

test('a sold-out product cannot start Checkout even with the button re-enabled', async ({ page }) => {
  await page.goto(SOLD_OUT)
  const button = page.getByRole('button', { name: /sold out/i })
  await expect(button).toBeDisabled()

  // A disabled button is not a security control: strip it and submit anyway.
  await button.evaluate((el) => el.removeAttribute('disabled'))
  const actionResponse = page.waitForResponse(
    (r) => r.request().method() === 'POST' && r.url().includes('testing-sold-out-product'),
  )
  await button.click()
  await actionResponse

  await expect(page).toHaveURL(/\/products\/testing-sold-out-product$/)
  expect(page.url()).not.toContain('stripe.com')
})

test('the success page is neutral, reachable while logged out, and creates no order', async ({ page }) => {
  const id = newSessionId()
  await page.goto(`/checkout/success?session_id=${id}`)

  await expect(page).toHaveURL(/\/checkout\/success/) // not bounced to /auth/login
  await expect(page.getByRole('heading', { name: /thank you/i })).toBeVisible()
  await expect(page.getByText(/confirming your payment/i)).toBeVisible()
  await expect(page.getByText(/confirmed|paid/i)).toHaveCount(0)
  expect(await countOrders(id)).toBe(0)
})
```

- [ ] **Step 3: Run them to verify they fail**

Run: `npx playwright test tests/checkout.spec.ts tests/product-detail.spec.ts --project=chromium`
Expected: FAIL. The Buy Now button is still `disabled` (`toBeEnabled` fails, click times out) and `/checkout/success` redirects to login or 404s.

- [ ] **Step 4: Share the currency constant**

In `lib/format.ts`, replace the whole file with:

```ts
export const CURRENCY = "USD";

export function formatPrice(cents: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: CURRENCY,
  }).format(cents / 100);
}
```

- [ ] **Step 5: Add `getProductById`**

Append to `lib/products.ts`:

```ts
export async function getProductById(id: number): Promise<Product | null> {
  const payload = await getPayload({ config })
  try {
    return await payload.findByID({
      collection: 'products',
      id,
      overrideAccess: false,
      depth: 0,
    })
  } catch {
    // findByID throws NotFound for an unknown id.
    return null
  }
}
```

- [ ] **Step 6: Create the Server Action**

Create `app/(app)/products/[slug]/actions.ts`:

```ts
'use server'

import { redirect } from 'next/navigation'
import { CURRENCY } from '@/lib/format'
import { getProductById } from '@/lib/products'
import { stripe } from '@/lib/stripe'

// Server Actions are public POST endpoints: treat formData as untrusted.
// The only thing read from the browser is productId. The price, name and
// currency all come from Payload, never from the form.
export async function buyNow(formData: FormData): Promise<void> {
  const raw = formData.get('productId')
  const id = typeof raw === 'string' ? Number(raw) : NaN
  if (!Number.isInteger(id) || id <= 0) redirect('/')

  const product = await getProductById(id)
  if (!product) redirect('/')
  if (!product.inStock) redirect(`/products/${product.slug}`)

  const siteUrl = process.env.SITE_URL
  if (!siteUrl) throw new Error('SITE_URL is not set')

  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: CURRENCY.toLowerCase(),
          unit_amount: product.priceInCents,
          product_data: { name: product.name },
        },
      },
    ],
    // Set by us, echoed back by the signature-verified webhook.
    metadata: { productId: String(product.id), productName: product.name },
    success_url: `${siteUrl}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${siteUrl}/products/${product.slug}`,
  })

  if (!session.url) throw new Error('Stripe did not return a Checkout URL')

  // redirect() throws, so it stays outside any try/catch.
  redirect(session.url)
}
```

- [ ] **Step 7: Wire the Buy Now form into the product page**

In `app/(app)/products/[slug]/page.tsx`, add the import below the `formatPrice` import:

```tsx
import { buyNow } from "./actions";
```

Replace the `<button ...>` block (lines 95-101):

```tsx
          <button
            type="button"
            disabled
            className="mt-4 border border-brand-ink px-6 py-3 uppercase tracking-widest disabled:opacity-40"
          >
            {product.inStock ? "Buy Now" : "Sold Out"}
          </button>
```

with:

```tsx
          <form action={buyNow} className="mt-4">
            <input type="hidden" name="productId" value={product.id} />
            <button
              type="submit"
              disabled={!product.inStock}
              className="border border-brand-ink px-6 py-3 uppercase tracking-widest disabled:opacity-40"
            >
              {product.inStock ? "Buy Now" : "Sold Out"}
            </button>
          </form>
```

- [ ] **Step 8: Create the neutral success page**

Create `app/(app)/checkout/success/page.tsx`:

```tsx
import Link from "next/link";

export const metadata = { title: "Thank you — TWOGATHER" };

// Deliberately static. Reaching this page proves nothing about payment: it
// reads no query params and no database, and never claims the order is paid.
// Paid orders exist only because the signature-verified Stripe webhook made them.
export default function CheckoutSuccessPage() {
  return (
    <main className="min-h-screen bg-brand-cream text-brand-ink">
      <div className="mx-auto flex max-w-xl flex-col gap-6 px-5 py-24">
        <Link href="/">
          <img src="/logo.svg" alt="TWOGATHER" className="h-10 w-auto" />
        </Link>
        <h1 className="font-serif text-3xl italic">Thank you</h1>
        <p>
          We&rsquo;re confirming your payment with Stripe. Your order will be
          recorded as soon as they let us know.
        </p>
        <Link href="/" className="underline">
          Back to the shop
        </Link>
      </div>
    </main>
  );
}
```

- [ ] **Step 9: Exempt `/checkout` from the Supabase login redirect**

In `proxy.ts`, change the comment block and matcher. Add a comment line below the `products` line:

```ts
     * - checkout (Stripe success page — public, no auth required)
```

and change the matcher string to:

```ts
    "/((?!_next/static|_next/image|favicon.ico|admin|api|products|checkout|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
```

- [ ] **Step 10: Run the tests to verify they pass**

Run: `npx playwright test tests/checkout.spec.ts tests/product-detail.spec.ts`
Expected: all pass in both projects. The first two `checkout.spec.ts` tests need network access and the sandbox key; if `waitForURL` times out, check the dev server log for a Stripe error (bad `STRIPE_SECRET_KEY`, or `SITE_URL` unset) before changing any code.

- [ ] **Step 11: Typecheck and commit**

```bash
npx tsc --noEmit
git add "app/(app)/products/[slug]/actions.ts" "app/(app)/products/[slug]/page.tsx" "app/(app)/checkout/success/page.tsx" lib/format.ts lib/products.ts proxy.ts tests/checkout.spec.ts tests/product-detail.spec.ts
git commit -m "feat: add Buy Now server action, success page and proxy exemption" -m "Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01UCBrwkGRsrp6qeihLrdKMg"
```

---

### Task 4: Full verification, real end-to-end run and deployment checklist

**Files:**
- Modify: `docs/superpowers/specs/2026-09-19-stripe-checkout-design.md` (record final deviations)

**Interfaces:**
- Consumes: everything above.
- Produces: verified acceptance criteria; nothing new in code.

- [ ] **Step 1: Static checks and full test suite**

```bash
npx tsc --noEmit
npm run lint
npm run test:e2e
```

Expected: `tsc` clean; `lint` shows no **new** errors versus `72bcc34` (pre-existing warnings such as `no-img-element` are not this phase's concern); the whole Playwright suite (Phase 2 tests + Tasks 1-3) passes in both projects.

- [ ] **Step 2: Production build and secret-leak check**

```bash
npm run build
grep -r -l -E "sk_test_|whsec_" .next/static || echo "no secrets in client bundle"
```

Expected: build succeeds; the grep prints `no secrets in client bundle`.

- [ ] **Step 3: Scan the diff for committed secrets**

```bash
git grep -n -E "(sk_test|whsec)_[A-Za-z0-9]{20,}" -- . ':!package-lock.json' || echo "no secrets committed"
```

Expected: `no secrets committed` (the tests use only the short placeholder `whsec_wrong`).

- [ ] **Step 4: Real end-to-end payment (manual, sandbox)**

1. Terminal A: `npm run dev`.
2. Terminal B: `stripe listen --events checkout.session.completed --forward-to localhost:3000/api/stripe/webhook` (the installed Stripe CLI refuses to start without an events flag). Confirm the `whsec_` it prints matches the one in `.env.local` (compare prefix and length only; if it differs, update `.env.local` and restart Terminal A).
3. Browser: open `/products/house-blend--drip-coffee`, click **Buy Now**, pay with `4242 4242 4242 4242`, any future expiry, any CVC.
4. Expected: redirect to `/checkout/success` showing "Thank you / confirming your payment"; Terminal B shows `checkout.session.completed` → `[200]`.
5. `/admin` → **Orders**: exactly one order, status `paid`, amount `1490`, currency `usd`, product name and buyer email correct.
6. Redelivery: `stripe events list --limit 3`, copy the `checkout.session.completed` id, then `stripe events resend <evt_id>`. Expected: Terminal B `[200]` again and **still exactly one** order.
7. Price-source check: in `/admin`, change the product's `priceInCents`, click Buy Now again, confirm Checkout shows the **new** price with no code change; change it back.
8. Delete the test order(s) in `/admin`.

- [ ] **Step 5: Update the spec with the deviations found while planning**

In `docs/superpowers/specs/2026-09-19-stripe-checkout-design.md`:
- Section 5 (flow step 3 and the **Errors** bullet): change "not found or !inStock -> redirect back to the product page" to "unknown or invalid `productId` -> redirect to `/` (there is no product page to return to); sold-out -> redirect to that product's page".
- Section 6: add a bullet "The migration also enables RLS on `orders` and revokes `anon`/`authenticated` grants. The Supabase Data API currently exposes only `graphql_public` (verified 2026-09-19), but new `public` tables inherit full anon grants, so this is defence in depth for customer emails."
- Section 11 item 5: replace with "Schema rollout is the hand-run SQL in `scripts/2026-09-19-create-orders-table.sql` (Phase 2 approach); applied and verified."

- [ ] **Step 6: Deployment checklist (record results; do not skip)**

Not automated. Run against the Vercel project, only with the human's go-ahead:

```bash
vercel env add STRIPE_SECRET_KEY production
vercel env add STRIPE_WEBHOOK_SECRET production   # the DASHBOARD endpoint's whsec_, not the CLI one
vercel env add SITE_URL production                # https://<production domain>
```

Then in the Stripe **sandbox** dashboard: Developers → Webhooks → add an endpoint `https://<production domain>/api/stripe/webhook` for the single event `checkout.session.completed`, and reveal its signing secret for the env var above. Also apply `scripts/2026-09-19-create-orders-table.sql` to any database the deployment uses. If Vercel Deployment Protection covers that deployment, Stripe will get 401/redirects: use the production domain or a bypass for this path.

- [ ] **Step 7: Commit**

```bash
git add docs/superpowers/specs/2026-09-19-stripe-checkout-design.md
git commit -m "docs: record Phase 3 deviations in checkout spec" -m "Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01UCBrwkGRsrp6qeihLrdKMg"
```

Then use superpowers:finishing-a-development-branch. Phase 2 (`storefront-phase2`) and Phase 3 (`checkout-phase3`) both still need to reach `master`.
