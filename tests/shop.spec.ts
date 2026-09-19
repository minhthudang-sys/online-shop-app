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
  // Scoped to panels: the desktop dot navigator has a link with the same name.
  const link = page.locator('main section').getByRole('link', { name: 'House Blend — Drip Coffee', exact: true })
  await link.focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(new RegExp(`/products/${DRIP}$`))
})

test('Buy Now on a panel reaches Stripe even though scrolling to it rewrites the URL hash', async ({ page }) => {
  await page.goto('/shop')
  await page.waitForLoadState('networkidle') // wait for hydration: the Server Action path differs from a plain form POST
  // The click scrolls the panel into view and the dot navigator rewrites the
  // hash meanwhile; that must not swallow the Server Action redirect.
  await page.locator(`[id="${DRIP}"]`).getByRole('button', { name: 'Buy Now' }).click()
  await page.waitForURL(/checkout\.stripe\.com/, { timeout: 30_000 })
  await expect(page.getByText('$14.90').first()).toBeVisible()
})
