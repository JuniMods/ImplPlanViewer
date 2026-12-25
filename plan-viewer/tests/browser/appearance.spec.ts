import type { Locator, Page } from '@playwright/test'

import { expect, test } from './test'

const getStyle = (locator: Locator, property: string): Promise<string> =>
  locator.evaluate((element, name) => getComputedStyle(element).getPropertyValue(name), property)

const getOverflow = (page: Page): Promise<number> =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

for (const { name, ...viewport } of [
  { name: '1920 px at 200% zoom', width: 960, height: 540 },
  { name: '1024 px', width: 1024, height: 768 },
  { name: '1280 px', width: 1280, height: 800 },
  { name: '1920 px', width: 1920, height: 1080 },
]) {
  test.describe(`with a window of ${name}`, () => {
    test.use({ viewport })

    test('nothing needs sideways scrolling', async ({ page }) => {
      await page.goto('./')
      await expect(page.getByTestId('plan-card')).toHaveCount(4)
      expect(await getOverflow(page)).toBe(0)

      await page.goto('./example/garden/001')
      await expect(page.locator('pre code')).toBeAttached()
      expect(await getOverflow(page)).toBe(0)
    })
  })
}

test('cards have the colors, spacing and fonts of DESIGN.md', async ({ page }) => {
  await page.goto('./')
  const card = page.getByTestId('plan-card').first()

  await expect(card).toHaveCSS('background-color', 'rgb(255, 255, 255)')
  await expect(card).toHaveCSS('color', 'rgb(17, 24, 39)')
  await expect(card).toHaveCSS('padding', '20px')
  await expect(card).toHaveCSS('font-family', /^"?Inter"?,/u)
  await expect(card.getByRole('heading')).toHaveCSS('font-size', '16px')
  expect(
    await page.evaluate(async () => (await document.fonts.load('16px Inter')).length)
  ).toBeGreaterThan(0)
  // An invalid token would drop the whole declaration without a message.
  expect(await getStyle(card, 'transition-duration')).not.toMatch(/^0s(?:, 0s)*$/u)
})

test('the dark theme changes the colors and survives a reload', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('./')
  const card = page.getByTestId('plan-card').first()
  await expect(card).toHaveCSS('background-color', 'rgb(255, 255, 255)')

  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(card).toHaveCSS('background-color', 'rgb(30, 41, 59)')
  await expect(card).toHaveCSS('color', 'rgb(241, 245, 249)')

  // From "system" to "light"
  await page.getByTestId('theme-toggle').click()
  await expect(card).toHaveCSS('background-color', 'rgb(255, 255, 255)')
  await page.reload()
  await expect(card).toHaveCSS('background-color', 'rgb(255, 255, 255)')

  // From "light" to "dark", against the system
  await page.emulateMedia({ colorScheme: 'light' })
  await page.getByTestId('theme-toggle').click()
  await expect(card).toHaveCSS('background-color', 'rgb(30, 41, 59)')
})

test('code is highlighted within the security policy', async ({ page }) => {
  await page.goto('./example/garden/001')
  await page.getByRole('heading', { name: '2. Tools' }).click()
  const code = page.locator('pre code')
  await expect(code).toContainText('brush --clean --all')

  const token = code.locator('span[class^="token-"]').first()
  await expect(token).toBeVisible()
  expect(await getStyle(token, 'color')).not.toBe(await getStyle(code, 'color'))
})

test('groups of areas stay apart in print', async ({ page }) => {
  await page.goto('./example/garden/002')
  const groups = page.getByTestId('scope-impact-map').locator('section')
  await expect(groups.nth(1)).toBeVisible()

  await page.emulateMedia({ media: 'print' })

  await expect(groups.nth(1)).toHaveCSS('margin-top', '16px')
})
