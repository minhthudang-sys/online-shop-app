import { test, expect } from '@playwright/test'

// Anonymous visitors must not be bounced to the Supabase login page.
for (const path of ['/shop', '/about']) {
  test(`${path} is reachable while logged out`, async ({ page }) => {
    await page.goto(path)
    expect(new URL(page.url()).pathname).toBe(path)
  })
}
