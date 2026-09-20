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
