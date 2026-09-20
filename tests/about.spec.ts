import { test, expect } from '@playwright/test'

test('about page renders its heading, sections and stays public', async ({ page, isMobile }) => {
  await page.goto('/about')
  expect(new URL(page.url()).pathname).toBe('/about')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('About us')
  await expect(page.getByRole('heading', { level: 2, name: 'Our story' })).toBeVisible()
  // On mobile, open the menu to expose nav links to accessibility tree
  if (isMobile) await page.getByText('Menu', { exact: true }).click()
  await expect(page.getByRole('link', { name: 'Shop' })).toHaveAttribute('href', '/shop')
})
