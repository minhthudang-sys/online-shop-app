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

test('dot navigator links jump to a panel', async ({ page, isMobile }) => {
  test.skip(isMobile, 'dot navigator is desktop only')
  await page.goto('/shop')
  await page.getByRole('link', { name: 'Testing Sold Out Product', exact: true }).first().click()
  await expect(page).toHaveURL(new RegExp(`#${SOLD_OUT}$`))
})

test('wheel scrolling does not snap back to the top', async ({ page, isMobile }) => {
  test.skip(isMobile, 'wheel scrolling is desktop only')
  await page.goto('/shop')
  await page.mouse.move(700, 450)
  await page.mouse.wheel(0, 120)
  await expect.poll(() => page.evaluate(() => Math.round(scrollY))).toBe(120)
  await page.waitForTimeout(500)
  expect(await page.evaluate(() => Math.round(scrollY))).toBe(120)
})

test('panel names link to their product page and are keyboard reachable', async ({ page }) => {
  await page.goto('/shop')
  // Scoped to panels: the desktop dot navigator has a link with the same name.
  const link = page.locator('main section').getByRole('link', { name: 'House Blend — Drip Coffee', exact: true })
  await link.focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(new RegExp(`/products/${DRIP}$`))
})

// Creates a real Checkout Session in the Stripe sandbox (needs STRIPE_SECRET_KEY and SITE_URL).
test('Buy Now on a panel reaches Stripe', async ({ page }) => {
  await page.goto('/shop')
  const buy = page.locator(`[id="${DRIP}"]`).getByRole('button', { name: 'Buy Now' })
  await expect(buy).toBeEnabled()
  await buy.click()
  await page.waitForURL(/checkout\.stripe\.com/, { timeout: 30_000 })
  await expect(page.getByText('$14.90').first()).toBeVisible()
})
