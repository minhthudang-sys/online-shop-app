import { test, expect } from '@playwright/test'

test('product detail page shows CMS data for a known slug', async ({ page }) => {
  await page.goto('/products/house-blend--drip-coffee')

  await expect(
    page.getByRole('heading', { name: 'House Blend — Drip Coffee' })
  ).toBeVisible()
  await expect(page.getByText('$14.90')).toBeVisible()
  await expect(page.getByText('Tulio Mambrini, Brasil')).toBeVisible()
  await expect(page.getByText('Chocolate Truffle, Dark Cherry')).toBeVisible()
  await expect(
    page.getByRole('button', { name: /buy now/i })
  ).toBeDisabled()
})

test('an unknown slug renders a not-found state', async ({ page }) => {
  const response = await page.goto('/products/does-not-exist')
  expect(response?.status()).toBe(404)
  await expect(page.getByText(/couldn.?t find that coffee/i)).toBeVisible()
})

test('sold-out product detail page disables the buy control', async ({ page }) => {
  await page.goto('/products/testing-sold-out-product')
  await expect(page.getByRole('button', { name: /sold out/i })).toBeDisabled()
})
