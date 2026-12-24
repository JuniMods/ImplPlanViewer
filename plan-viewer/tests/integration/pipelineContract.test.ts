import fs from 'node:fs'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'

import { getActivePinia, type Pinia } from 'pinia'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import {
  extractBundledManifests,
  initializeStoresFromBundledManifests,
} from '../../src/bootstrap/storeInitialization'
import type { PlanMetadata } from '../../src/types'
import HomeView from '../../src/views/HomeView.vue'
import PlanDetailView from '../../src/views/PlanDetailView.vue'
import { renderWithRouter } from '../support/renderWithRouter'

// The scripts run the way they do in the workflow, so Node loads the parser and not Vite.
const requireScript = createRequire(import.meta.url)
const rootDir = path.resolve(__dirname, '../../..')
const { parsePlans } = requireScript(path.join(rootDir, 'scripts/parse-plans.js'))
const { generateManifests } = requireScript(path.join(rootDir, 'scripts/generate-manifests.js'))
const { validateManifests } = requireScript(path.join(rootDir, 'scripts/validate-manifests.js'))

const REPOSITORY = 'JuniMods/Garden'

const DETAILED_PLAN = `# Implementation Plan: Paint the shed

> **Type:** \`Bug-Fix\`
> **Scope:** Shed (roof, door), Fence
> **Priority:** \`critical\`

---

## Problem/Objective
The shed is **grey**.

---

## 2. Current State
Nobody has painted it.

## Proposed Changes

### 1. Shed 🎨
- **What:** Replace the paint
  - red outside
  - white inside
- **Why:** Red is easier to find.
- **How:** Use a \`brush\`.

## Implementation Steps

1. **Phase 1: Prepare**
   - [x] Buy paint
2. **Phase 2: Paint**
   - [ ] Paint the **wall**
     - two coats

## Testing
Look at it from the street.

## Rollout
Invite the neighbours.

## Success Criteria
- [x] Paint is there
- [x] \`Brush\` is there

## Notes
Needs a dry day.
`

const FLAT_PLAN = `# Implementation Plan: Mow the lawn

> **Type:** \`chore\`
> **Scope:** Lawn
> **Priority:** \`low\`

## Implementation Steps
1. Fill the tank
2. Mow
`.replaceAll('\n', '\r\n')

const createFile = (name: string, content: string) => ({
  name,
  path: `implementation-plans/${name}`,
  content,
  htmlUrl: `https://github.com/${REPOSITORY}/blob/main/implementation-plans/${name}`,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-02-03T00:00:00Z',
})

const repository = {
  id: 7,
  name: 'Garden',
  fullName: REPOSITORY,
  description: null,
  htmlUrl: `https://github.com/${REPOSITORY}`,
  defaultBranch: 'main',
  private: false,
  archived: false,
  disabled: false,
  topics: [],
  planCount: 0,
  updatedAt: '2026-01-01T00:00:00Z',
}

const readText = (html: string): string =>
  html
    .replace(/<!--.*?-->/gsu, '')
    .replace(/<[^>]+>/gu, ' ')
    .replace(/\s+/gu, ' ')

describe.each([true, false])('contract with publishFreeText = %s', (publishFreeText) => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'contract-'))
  let payloads: unknown[] = []

  const renderPath = async (view: typeof HomeView | typeof PlanDetailView, to: string) => {
    const { html } = await renderWithRouter(view, {
      path: to,
      seed: () => {
        initializeStoresFromBundledManifests(getActivePinia() as Pinia, payloads)
      },
    })
    return { html, text: readText(html) }
  }

  beforeAll(() => {
    const template = fs.readFileSync(path.join(rootDir, 'TEMPLATE.md'), 'utf8')
    const files = [
      createFile('001_paint_the_shed.md', DETAILED_PLAN),
      createFile('2-implementation-plan-mow-the-lawn.md', FLAT_PLAN),
      createFile('003_from_template.md', template),
    ]
    const parsed = parsePlans({ repository: REPOSITORY, files }, { publishFreeText })
    const { writtenFiles } = generateManifests({
      repositories: [repository],
      parsedResults: [parsed],
      outputDir: dataDir,
    }) as { writtenFiles: string[] }
    payloads = writtenFiles.map((file) => JSON.parse(fs.readFileSync(file, 'utf8')) as unknown)
  })

  afterAll(() => fs.rmSync(dataDir, { recursive: true, force: true }))

  it('writes manifests that both sides accept', () => {
    expect(validateManifests({ dataDir })).toEqual({ valid: true, errors: [], warnings: [] })

    const { repositoryIssues, planIssues, repoPlansManifests } = extractBundledManifests(payloads)
    expect([...repositoryIssues, ...planIssues]).toEqual([])
    expect(repoPlansManifests[0]?.plans.map((plan: PlanMetadata) => plan.title)).toEqual([
      'Paint the shed',
      'Mow the lawn',
      '[Short Title]',
    ])
  })

  it('fills the plan cards', async () => {
    const { text } = await renderPath(HomeView, '/')

    for (const expected of ['#001', 'Paint the shed', '75%', '#002']) {
      expect(text).toContain(expected)
    }
    expect(text.includes('The shed is grey.')).toBe(publishFreeText)
  })

  it('fills every section of the detail page', async () => {
    const { html, text } = await renderPath(PlanDetailView, '/JuniMods/Garden/001')

    for (const expected of [
      'Paint the shed',
      'Replace the paint',
      'white inside',
      'Red is easier to find.',
      'Prepare',
      'Buy paint',
      'Paint the wall',
      'Look at it from the street.',
      'Invite the neighbours.',
      'Brush is there',
      'Shed',
      'Fence',
    ]) {
      expect(text).toContain(expected)
    }
    for (const freeText of ['The shed is grey', 'Nobody has painted it.', 'Needs a dry day.']) {
      expect(text.includes(freeText)).toBe(publishFreeText)
    }
    expect(html).toContain(
      'href="https://github.com/JuniMods/Garden/blob/main/implementation-plans/001_paint_the_shed.md"'
    )
    expect(html).toContain('2026-02-03')
    expect(html).toContain('Paint the <strong>wall</strong>')
    expect(html).toContain('<li>two coats</li>')
    expect(html).toContain('<code class="inline-code">Brush</code>')
  })

  it('shows steps without a status and no made-up progress', async () => {
    const { text } = await renderPath(PlanDetailView, '/JuniMods/Garden/002')

    expect(text).toContain('Fill the tank')
    expect(text).not.toContain('0%')
  })
})
