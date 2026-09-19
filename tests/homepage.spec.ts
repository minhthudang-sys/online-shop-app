import { test, expect } from '@playwright/test'

test('homepage shows products from Payload, not hard-coded data', async ({ page }) => {
  await page.goto('/')

  // Scoped with exact:true and .filter() because the catalogue also contains
  // other products whose names start with "House Blend" (e.g. "House Blend —
  // Coffee Beans"), which would otherwise match a substring/regex locator too.
  const heading = page.getByRole('heading', { name: 'House Blend — Drip Coffee', exact: true })
  await expect(heading).toBeVisible()
  await expect(page.getByText('$14.90')).toBeVisible()

  const productLink = page.getByRole('link').filter({ has: heading })
  await expect(productLink).toHaveAttribute('href', '/products/house-blend--drip-coffee')

  const productImage = productLink.getByRole('img')
  await expect(productImage).toBeVisible()
})
