import { test, expect } from '@playwright/test'

test('homepage responds', async ({ page }) => {
  const response = await page.goto('/')
  expect(response?.ok()).toBeTruthy()
})
