import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'

import { launch } from 'chrome-launcher'
import lighthouse, { desktopConfig } from 'lighthouse'

import { BASE_PATH, DIST_DIRECTORY, startPagesServer } from './pages-server.mjs'

/** The lowest accepted scores. Speed depends on the machine, everything else does not. */
const MINIMUM_SCORES = {
  performance: 90,
  accessibility: 100,
  'best-practices': 100,
  seo: 100,
}

const REPORT_DIRECTORY = resolve(import.meta.dirname, '../reports/lighthouse')

const server = await startPagesServer({ root: DIST_DIRECTORY, basePath: BASE_PATH })

try {
  const chrome = await launch({ chromeFlags: ['--headless=new'] })

  try {
    const result = await lighthouse(
      server.url,
      { port: chrome.port, output: ['html', 'json'], logLevel: 'error' },
      desktopConfig
    )
    if (!result || result.lhr.runtimeError) {
      throw new Error(result?.lhr.runtimeError?.message ?? 'Lighthouse returned no result')
    }

    const [html, json] = result.report
    await mkdir(REPORT_DIRECTORY, { recursive: true })
    await writeFile(join(REPORT_DIRECTORY, 'report.html'), html)
    await writeFile(join(REPORT_DIRECTORY, 'report.json'), json)

    console.log(`Lighthouse scores of ${result.lhr.finalDisplayedUrl}`)
    for (const [category, minimum] of Object.entries(MINIMUM_SCORES)) {
      const score = Math.round((result.lhr.categories[category]?.score ?? 0) * 100)
      console.log(`- ${category}: ${score} (at least ${minimum})`)
      if (score < minimum) {
        process.exitCode = 1
      }
    }
    console.log(`Report: ${join(REPORT_DIRECTORY, 'report.html')}`)
  } finally {
    chrome.kill()
  }
} finally {
  await server.close()
}
