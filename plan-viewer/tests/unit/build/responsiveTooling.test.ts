import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

const packageJsonPath = resolve(process.cwd(), 'package.json')
const responsiveScriptPath = resolve(process.cwd(), 'scripts/run-responsive-smoke.mjs')

describe('responsive tooling', () => {
  it('defines responsive smoke script command', () => {
    const packageJson = JSON.parse(readFileSync(packageJsonPath, 'utf-8')) as {
      scripts?: Record<string, string>
    }

    expect(packageJson.scripts?.['test:responsive']).toContain('run-responsive-smoke.mjs')
  })

  it('covers the supported widths, including 200% zoom, on overview and detail page', () => {
    const script = readFileSync(responsiveScriptPath, 'utf-8')

    expect(script).toContain("import('playwright')")
    expect([...script.matchAll(/ width: (\d+)/gu)].map(([, width]) => Number(width))).toEqual([
      960, 1024, 1280, 1920,
    ])
    expect(script).toContain('[data-testid="home-view"]')
    expect(script).toContain('[data-testid="plan-search"]')
    expect(script).toContain('[data-testid="plan-header"]')
    expect(script.match(/await assertNoSidewaysScrolling/gu)).toHaveLength(2)
  })
})
