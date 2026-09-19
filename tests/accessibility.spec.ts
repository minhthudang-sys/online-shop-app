import { test, expect } from '@playwright/test'

test('homepage has a single top-level heading and accessible images/links', async ({ page }) => {
  await page.goto('/')

  // Scoped to `main` to check the app's own content, not the Next.js dev-only
  // route indicator overlay (devIndicators), which Next.js renders outside
  // `main` in development and omits entirely from production builds.
  const content = page.locator('main')

  const h1s = content.getByRole('heading', { level: 1 })
  await expect(h1s).toHaveCount(1)
  await expect(h1s.first()).toBeVisible()

  const images = await content.getByRole('img').all()
  for (const image of images) {
    await expect(image).toHaveAccessibleName(/.+/)
  }

  const links = await content.getByRole('link').all()
  for (const link of links) {
    await expect(link).toHaveAccessibleName(/.+/)
  }
})

test('product page is keyboard reachable', async ({ page }) => {
  await page.goto('/')
  // Scoped with exact:true and .filter() because the catalogue also contains
  // other products whose names start with "House Blend" (e.g. "House Blend —
  // Coffee Beans"), which would otherwise match a substring/regex locator too.
  const heading = page.getByRole('heading', { name: 'House Blend — Drip Coffee', exact: true })
  const productLink = page.getByRole('link').filter({ has: heading })
  await productLink.focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/products\/house-blend--drip-coffee/)
})
