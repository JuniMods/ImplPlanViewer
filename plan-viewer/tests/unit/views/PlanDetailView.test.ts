import { describe, expect, it } from 'vitest'

import { usePlanListStore, usePlansStore, useRepositoriesStore } from '../../../src/stores'
import type { PlanMetadata, Repository } from '../../../src/types'
import { parsePlan } from '../../../src/utils/parsers/planParser'
import PlanDetailView from '../../../src/views/PlanDetailView.vue'
import { renderWithRouter } from '../../support/renderWithRouter'

const repository: Repository = {
  id: 11,
  name: 'ImplPlanViewer',
  fullName: 'JuniMods/ImplPlanViewer',
  description: 'Viewer repository',
  htmlUrl: 'https://github.com/JuniMods/ImplPlanViewer',
  defaultBranch: 'main',
  private: false,
  archived: false,
  disabled: false,
  topics: ['impl-plan-viewer'],
  planCount: 2,
  updatedAt: '2026-04-01T00:00:00.000Z',
}

const markdownPlan = `# Implementation Plan: Detail view

## Problem / Objective
Build the detail screen.

## Current State
The route exists but no page is wired yet.

## Proposed Changes
### 1. Detail Layout
- **What:** Render the complete detail layout.
- **Why:** Users need context for a single plan.
- **How:** Compose the existing detail components.

## Implementation Steps
1. **Phase 1: View Composition**
   - [x] Mount all detail sections
   - [ ] Add keyboard navigation handlers

2. **Phase 2: Validation**
   - [x] Add integration test coverage

## Testing Strategy
- Verify detail sections render for a valid plan.

## Rollout
- Release with existing views update.

## Success Criteria
- [x] Detail route renders all sections.
- [ ] Keyboard navigation works.

## Notes
- Keep links shareable.
`

const createParsedPlan = (name: string, publishFreeText = true): PlanMetadata =>
  parsePlan(
    {
      repository: repository.fullName,
      path: `implementation-plans/${name}`,
      name,
      content: markdownPlan,
    },
    { publishFreeText }
  )

const otherRepository: Repository = {
  ...repository,
  id: 12,
  name: 'Other',
  fullName: 'JuniMods/Other',
}

const renderPlanDetailView = async (
  path: string,
  plans: PlanMetadata[] = [createParsedPlan('67_detail.md'), createParsedPlan('68_other.md')]
): Promise<string> => {
  const { html } = await renderWithRouter(PlanDetailView, {
    path,
    seed: () => {
      useRepositoriesStore().$patch({
        all: [otherRepository, repository],
      })
      usePlansStore().$patch({
        byRepository: { [repository.fullName]: plans, [otherRepository.fullName]: [] },
      })
    },
  })
  return html
}

describe('PlanDetailView', () => {
  it('renders all sections of a parsed plan', async () => {
    const html = await renderPlanDetailView('/JuniMods/ImplPlanViewer/67')

    expect(html).toContain('data-testid="plan-detail-view"')
    expect(html).toContain('data-testid="error-boundary"')
    expect(html).toContain('data-testid="plan-header"')
    expect(html).toContain('data-testid="objective-block"')
    expect(html).toContain('data-testid="ai-intent-card"')
    expect(html).toContain('data-testid="scope-impact-map"')
    expect(html).toContain('data-testid="phase-timeline"')
    expect(html).toContain('data-testid="testing-panel"')
    expect(html).toContain('data-testid="rollout-panel"')
    expect(html).toContain('data-testid="success-criteria"')
    expect(html).toContain('data-testid="notes-section"')
    expect(html).toContain('data-testid="metadata-footer"')
    expect(html).not.toContain('data-testid="plan-detail-free-text-withheld"')
    expect(html).toContain('data-testid="plan-navigation"')
    for (const text of [
      'Implementation Plan: Detail view',
      'Build the detail screen.',
      'The route exists but no page is wired yet.',
      'Detail Layout',
      'Users need context for a single plan.',
      'View Composition',
      'Add integration test coverage',
      'Verify detail sections render for a valid plan.',
      'Release with existing views update.',
      'Keyboard navigation works.',
      'Keep links shareable.',
    ]) {
      expect(html).toContain(text)
    }
  })

  it('connects the areas of the scope map with the cards of their changes', async () => {
    const html = await renderPlanDetailView('/JuniMods/ImplPlanViewer/67')

    expect(html).toMatch(/<article[^>]*id="plan-change-1"/u)
    expect(html).toMatch(/<button[^>]*scope-impact-map__name[^>]*>\s*Detail Layout\s*<\/button>/u)
  })

  it('names withheld free text once instead of showing empty sections', async () => {
    const html = await renderPlanDetailView('/JuniMods/ImplPlanViewer/67', [
      createParsedPlan('67_detail.md', false),
    ])

    expect(html).toContain('data-testid="plan-detail-free-text-withheld"')
    for (const text of [
      'data-testid="objective-block"',
      'data-testid="notes-section"',
      '#plan-objective',
      '#plan-notes',
      'No problem/objective details available.',
      'No additional notes provided yet.',
      'Build the detail screen.',
    ]) {
      expect(html).not.toContain(text)
    }
    expect(html).toContain('Users need context for a single plan.')
    expect(html).toContain('Release with existing views update.')
  })

  it('shows no share of completed items if the progress is unknown', async () => {
    const plan = createParsedPlan('67_detail.md')
    const known = await renderPlanDetailView('/JuniMods/ImplPlanViewer/67', [plan])
    const unknown = await renderPlanDetailView('/JuniMods/ImplPlanViewer/67', [
      { ...plan, completionPercentage: null },
    ])

    expect(known).toMatch(/\d+\/\d+ steps complete/u)
    expect(known).toMatch(/\d+\/\d+ criteria complete/u)
    expect(known).toContain('role="progressbar"')
    expect(unknown).not.toMatch(/(?:steps|criteria) complete/u)
    expect(unknown).toMatch(/\d+ steps, status unknown/u)
    expect(unknown).toMatch(/\d+ criteria, status unknown/u)
    expect(unknown).not.toContain('role="progressbar"')
  })

  it('links to its sections without calling them the current page', async () => {
    const html = await renderPlanDetailView('/JuniMods/ImplPlanViewer/67?q=a')
    const links = [...html.matchAll(/<a [^>]*href="([^"]*#plan-[^"]*)"[^>]*>/gu)]

    expect(links.map(([, href]) => href)).toEqual(
      ['objective', 'intent', 'timeline', 'testing', 'success', 'notes'].map(
        (name) => `/ImplPlanViewer/JuniMods/ImplPlanViewer/067?q=a#plan-${name}`
      )
    )
    for (const [link, href] of links) {
      expect(html).toContain(`id="${href?.split('#')[1]}"`)
      expect(link).toContain('aria-current="false"')
    }
  })

  it('names what could not be read, but nothing about withheld text', async () => {
    const plan = createParsedPlan('67_detail.md')
    const complete = await renderPlanDetailView('/JuniMods/ImplPlanViewer/67', [
      { ...plan, validationIssues: [] },
    ])
    const incomplete = await renderPlanDetailView('/JuniMods/ImplPlanViewer/67', [
      { ...plan, validationIssues: ['Type is missing'] },
    ])

    expect(complete).not.toContain('data-testid="plan-issues"')
    expect(incomplete).toContain('Type is missing')
  })

  it('leaves out empty notes, because they are optional', async () => {
    const html = await renderPlanDetailView('/JuniMods/ImplPlanViewer/67', [
      { ...createParsedPlan('67_detail.md'), notes: ' ' },
    ])

    expect(html).not.toContain('data-testid="notes-section"')
    expect(html).not.toContain('#plan-notes')
  })

  it('explains the address of a plan whose repository could not be loaded', async () => {
    const { html, router } = await renderWithRouter(PlanDetailView, {
      path: '/JuniMods/Other/005',
      seed: () => {
        useRepositoriesStore().all = [{ ...otherRepository, loadStatus: 'failed' }]
      },
    })

    expect(router.currentRoute.value.fullPath).toBe('/JuniMods/Other/005')
    expect(html).toContain('Plan not available')
    expect(html).toContain('The plans of JuniMods/Other could not be loaded')
  })

  it('renders a not-found state for invalid route params', async () => {
    const html = await renderPlanDetailView('/JuniMods/ImplPlanViewer/999')

    expect(html).toContain('data-testid="plan-detail-not-found"')
    expect(html).not.toContain('data-testid="plan-header"')
  })

  it('selects the repository of a deep link and links back to it', async () => {
    const html = await renderPlanDetailView('/JuniMods/ImplPlanViewer/67')

    expect(usePlanListStore().repository?.fullName).toBe('JuniMods/ImplPlanViewer')
    expect(html).toMatch(/href="\/ImplPlanViewer\/JuniMods\/ImplPlanViewer"[^>]*plan-header-back/u)
    expect(html).toContain('Plan 1 of 2')
    expect(html).toContain('href="/ImplPlanViewer/JuniMods/ImplPlanViewer/068"')
  })
})
