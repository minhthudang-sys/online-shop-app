import { test, expect, devices } from '@playwright/test'

test.use({ ...devices['iPhone 13'] })

test('homepage product grid is usable on a mobile viewport', async ({ page }) => {
  await page.goto('/')
  await expect(
    page.getByRole('heading', { name: 'House Blend — Drip Coffee', exact: true })
  ).toBeVisible()
})
