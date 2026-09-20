import { test, expect, devices } from '@playwright/test'

test.use({ ...devices['iPhone 13'] })

for (const path of ['/', '/shop', '/about']) {
  test(`${path} is usable on a mobile viewport without horizontal scroll`, async ({ page }) => {
    await page.goto(path)
    await expect(page.getByRole('heading').first()).toBeAttached()
    // /shop's only heading up front is sr-only: wait for a real panel to render.
    if (path === '/shop') await expect(page.locator('main section').first()).toBeVisible()
    const overflowX = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    )
    expect(overflowX).toBeLessThanOrEqual(1)
  })
}

test('/shop shows a known product on mobile', async ({ page }) => {
  await page.goto('/shop')
  await expect(
    page.getByRole('heading', { name: 'House Blend — Drip Coffee', exact: true }),
  ).toBeVisible()
})

test('mobile menu opens and lists the nav links', async ({ page }) => {
  await page.goto('/')
  await page.getByText('Menu', { exact: true }).click()
  await expect(page.getByRole('link', { name: 'About' })).toBeVisible()
})
