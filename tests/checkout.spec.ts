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
  const response = await actionResponse

  // Next applies a Server Action redirect client-side only after the response
  // arrives, so assert on the action's own redirect header ("<url>;<type>")
  // rather than on the browser URL, which has not navigated yet.
  const redirectTarget = (response.headers()['x-action-redirect'] ?? '').split(';')[0]
  expect(redirectTarget).toBe('/products/testing-sold-out-product')
  expect(redirectTarget).not.toContain('stripe')
  await expect(page).toHaveURL(/\/products\/testing-sold-out-product$/)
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
