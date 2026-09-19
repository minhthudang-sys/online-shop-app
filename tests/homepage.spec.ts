import { test, expect } from '@playwright/test'

test('landing has the tagline as its single h1, the tag, and a CTA to /shop', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Good coffee brings us together.')
  await expect(page.getByText('Specialty Coffee', { exact: true })).toBeVisible()

  await page.getByRole('link', { name: 'Shop drip bags' }).click()
  await expect(page).toHaveURL(/\/shop$/)
})

test('desktop landing fits in a single screen', async ({ page, isMobile }) => {
  test.skip(isMobile, 'single-screen layout is desktop only')
  await page.goto('/')
  const overflow = await page.evaluate(
    () => document.documentElement.scrollHeight - window.innerHeight,
  )
  expect(overflow).toBeLessThanOrEqual(1)
})

test('landing no longer renders a product grid', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('link', { name: /house blend/i })).toHaveCount(0)
})
