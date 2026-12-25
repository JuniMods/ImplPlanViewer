import { expect, test } from './test'

const SHED = 'Paint the garden shed'
const PUMP = 'Repair the pond pump'

test('finds a plan, opens it and returns to the same list', async ({ page }) => {
  await page.goto('./')
  const cards = page.getByTestId('plan-card')
  await expect(cards).toHaveCount(4)

  await page.getByTestId('plan-filters-types').getByRole('button', { name: 'feature' }).click()
  await expect(cards).toHaveCount(1)
  await page.getByRole('button', { name: 'Clear filters' }).click()
  await expect(cards).toHaveCount(4)

  await page.keyboard.press('/')
  await page.keyboard.type('nobody')
  await expect(cards).toHaveCount(2)
  await expect(page).toHaveURL(/\?repo=all&q=nobody$/u)

  // Next to the title, so the whole card has to react.
  await cards.filter({ hasText: SHED }).click({ position: { x: 20, y: 20 } })
  await expect(page).toHaveURL(/\/ImplPlanViewer\/example\/garden\/001$/u)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Implementation Plan: ${SHED}`)
  await expect(page.getByText('The shed is grey and hard to find in winter.')).toBeVisible()
  await expect(page.getByText('Sand the walls')).toBeVisible()

  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/\?repo=all&q=nobody$/u)
  await expect(cards).toHaveCount(2)

  await page.goBack()
  await expect(page.getByRole('heading', { level: 1 })).toContainText(SHED)
})

test('opens a shared link, also after a reload', async ({ page }) => {
  // GitHub Pages has no file for this address.
  const response = await page.goto('./example/garden/002')
  expect(response?.status()).toBe(404)
  await expect(page).toHaveTitle(`${PUMP} – example/garden`)

  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toContainText(PUMP)

  await page.getByTestId('plan-navigation-prev').click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText(SHED)
})

test('shows the linked section of a plan', async ({ page }) => {
  await page.goto('./example/garden/001#plan-success')

  await expect(page.getByRole('heading', { name: 'Success Criteria' })).toBeInViewport()
  await expect(page.getByRole('heading', { level: 1 })).not.toBeInViewport()
})

test('explains an address that does not exist', async ({ page }) => {
  await page.goto('./does/not/exist')

  await expect(page.getByTestId('not-found-view')).toBeVisible()
  await page.getByTestId('not-found-home-link').click()
  await expect(page.getByTestId('plan-card')).toHaveCount(4)
})

test('names what is missing in the data', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByTestId('failed-repositories')).toContainText('example/cellar')
  await page.getByText('Some plan data is missing or incomplete').click()
  await expect(page.getByText('004_fence.md: Binary file')).toBeVisible()

  await page.getByTestId('repository-select').selectOption('example/attic')
  await expect(page).toHaveURL(/\/example\/attic$/u)
  await expect(page.getByTestId('plan-empty-state')).toContainText('No plans yet')

  await page.goto('./example/cellar/001')
  await expect(page.getByTestId('plan-detail-unavailable')).toBeVisible()
})

test.describe('when something unexpected fails', () => {
  test.use({ allowsErrors: true })

  test('says so instead of ignoring it', async ({ page }) => {
    await page.goto('./')
    await page.evaluate(() => {
      document.documentElement.setAttribute = () => {
        throw new Error('Broken on purpose')
      }
    })

    // From the system's theme to light and dark.
    await page.getByTestId('theme-toggle').click()
    await page.getByTestId('theme-toggle').click()

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Something went wrong')
  })
})

test.describe('when a file of the app is missing', () => {
  test.use({ allowsErrors: true })

  test('offers another try, which opens the page', async ({ page, errors }) => {
    const file = '**/assets/PlanDetailView-*.js'
    await page.goto('./')
    await page.route(file, (route) => route.abort())

    await page.getByRole('link', { name: SHED }).click()
    await expect(page.getByTestId('error-view')).toBeVisible()
    await expect(page).toHaveURL(/\/example\/garden\/001$/u)

    await page.unroute(file)
    await page.getByRole('button', { name: 'Try again' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toContainText(SHED)
    expect(errors.filter((message) => message.includes('Content Security Policy'))).toEqual([])
  })
})
