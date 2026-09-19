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

test("a paid session whose email Payload's email validator would reject still creates the order", async ({ request }) => {
  const id = track(newSessionId())
  const response = await request.post(
    URL,
    signedRequest(buildCheckoutCompletedEvent({ id, email: 'josé@example.com' })),
  )
  expect(response.status()).toBe(200)
  expect((await response.json()).result).toBe('created')
  expect(await countOrders(id)).toBe(1)
  expect((await getOrder(id))?.customer_email).toBe('josé@example.com')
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
  // The unique index lets exactly one insert win.
  const results = await Promise.all(responses.map(async (r) => (await r.json()).result))
  expect(results.filter((r) => r === 'created')).toHaveLength(1)
  expect(results.filter((r) => r === 'duplicate')).toHaveLength(4)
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
  expect((await response.json()).result).toBe('ignored')
  expect(await countOrders(id)).toBe(0)
})
