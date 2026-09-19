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
