import { spawn } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'

const HOST = '127.0.0.1'
const PORT = Number(process.env.RESPONSIVE_PORT ?? '4175')
const TARGET_URL = `http://${HOST}:${PORT}/ImplPlanViewer/`

const viewportMatrix = [
  // 1920px at 200% zoom
  { name: 'desktop-zoomed', width: 960, height: 540 },
  { name: 'desktop-small', width: 1024, height: 768 },
  { name: 'desktop', width: 1280, height: 800 },
  { name: 'desktop-wide', width: 1920, height: 1080 },
]

const startPreviewServer = () =>
  spawn('npm', ['run', 'preview', '--', '--host', HOST, '--port', String(PORT), '--strictPort'], {
    stdio: ['ignore', 'inherit', 'inherit'],
    shell: process.platform === 'win32',
  })

const waitForServer = async () => {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    try {
      const response = await fetch(TARGET_URL, { method: 'HEAD' })
      if (response.ok) {
        return
      }
    } catch {
      // wait for server
    }

    await delay(500)
  }

  throw new Error(`Timed out waiting for preview server at ${TARGET_URL}`)
}

const stopProcess = (processHandle) => {
  if (processHandle.exitCode === null) {
    process.kill(processHandle.pid)
  }
}

const assertNoSidewaysScrolling = async (page) => {
  const { content, viewport } = await page.evaluate(() => ({
    content: document.documentElement.scrollWidth,
    viewport: document.documentElement.clientWidth,
  }))

  if (content > viewport) {
    throw new Error(`${page.url()} is ${content}px wide in a viewport of ${viewport}px`)
  }
}

const run = async () => {
  let playwrightModule
  try {
    playwrightModule = await import('playwright')
  } catch {
    console.warn('Skipping responsive smoke test: playwright is not installed.')
    return
  }

  const previewServer = startPreviewServer()
  const browser = await playwrightModule.chromium.launch({ headless: true })
  const results = []

  try {
    await waitForServer()

    for (const viewport of viewportMatrix) {
      const context = await browser.newContext({ viewport })
      const page = await context.newPage()

      try {
        await page.goto(TARGET_URL, { waitUntil: 'networkidle' })
        await page.locator('[data-testid="home-view"]').first().waitFor({ timeout: 5_000 })
        await page.locator('[data-testid="plan-search"]').first().waitFor({ timeout: 5_000 })
        await assertNoSidewaysScrolling(page)

        await page.locator('[data-testid="plan-card-link"]').first().click({ timeout: 5_000 })
        await page.locator('[data-testid="plan-header"]').first().waitFor({ timeout: 5_000 })
        await assertNoSidewaysScrolling(page)
        results.push({ viewport: viewport.name, status: 'passed' })
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        results.push({ viewport: viewport.name, status: 'failed', message })
      } finally {
        await context.close()
      }
    }
  } finally {
    await browser.close()
    stopProcess(previewServer)
  }

  console.log('Responsive smoke summary:')
  for (const result of results) {
    const suffix = 'message' in result ? ` (${result.message})` : ''
    console.log(`- ${result.viewport}: ${result.status}${suffix}`)
  }

  if (results.some((result) => result.status === 'failed')) {
    process.exitCode = 1
  }
}

void run()
