import { startPagesServer } from './pages-server.mjs'

const PORT = Number(process.env.CROSS_BROWSER_PORT ?? '4174')
const BASE_PATH = '/ImplPlanViewer/'

const isMissingBrowserError = (error) =>
  error instanceof Error &&
  (error.message.includes('Executable doesn') ||
    error.message.includes('browserType.launch') ||
    error.message.includes('Please run the following command'))

const run = async () => {
  let playwrightModule
  try {
    playwrightModule = await import('playwright')
  } catch {
    console.warn('Skipping cross-browser smoke test: playwright is not installed.')
    return
  }

  const browserMatrix = [
    { name: 'chromium', type: playwrightModule.chromium },
    { name: 'firefox', type: playwrightModule.firefox },
    { name: 'webkit', type: playwrightModule.webkit },
  ]

  const server = await startPagesServer({ root: 'dist', basePath: BASE_PATH, port: PORT })
  const results = []

  try {
    for (const browserEntry of browserMatrix) {
      try {
        const browser = await browserEntry.type.launch({ headless: true })
        const page = await browser.newPage()
        await page.goto(server.url, { waitUntil: 'networkidle' })
        await page.locator('[data-testid="error-boundary"]').first().waitFor({ timeout: 5_000 })
        await page.locator('#main-content').first().waitFor({ timeout: 5_000 })
        await page.goto(`${server.url}does/not/exist`, { waitUntil: 'networkidle' })
        await page.locator('[data-testid="not-found-view"]').first().waitFor({ timeout: 5_000 })
        await browser.close()
        results.push({ browser: browserEntry.name, status: 'passed' })
      } catch (error) {
        if (isMissingBrowserError(error)) {
          results.push({ browser: browserEntry.name, status: 'skipped' })
          console.warn(`Skipping ${browserEntry.name}: browser runtime is not installed.`)
          continue
        }

        const message = error instanceof Error ? error.message : String(error)
        results.push({ browser: browserEntry.name, status: 'failed', message })
      }
    }
  } finally {
    await server.close()
  }

  console.log('Cross-browser smoke summary:')
  for (const result of results) {
    const suffix = 'message' in result ? ` (${result.message})` : ''
    console.log(`- ${result.browser}: ${result.status}${suffix}`)
  }

  const failed = results.filter((result) => result.status === 'failed')
  if (failed.length > 0) {
    process.exitCode = 1
  }
}

void run()
