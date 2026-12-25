import { describe, expect, it } from 'vitest'

import PlanHeader from '../../../../src/components/detail/PlanHeader.vue'
import { useRepositoriesStore } from '../../../../src/stores'
import { PlanType, Priority, type PlanMetadata, type Repository } from '../../../../src/types'
import { createPlan } from '../../../support/createPlan'
import { BASE_PATH, renderWithRouter } from '../../../support/renderWithRouter'

const repository: Repository = {
  id: 7,
  name: 'ImplPlanViewer',
  fullName: 'JuniMods/ImplPlanViewer',
  description: null,
  htmlUrl: 'https://github.com/JuniMods/ImplPlanViewer',
  defaultBranch: 'main',
  private: false,
  archived: false,
  disabled: false,
  topics: [],
  planCount: 55,
  updatedAt: '2026-01-01T00:00:00.000Z',
}

const renderHeader = async (plan: PlanMetadata, path = '/'): Promise<string> =>
  (
    await renderWithRouter(PlanHeader, {
      path,
      props: { plan, repository },
      seed: () => {
        useRepositoriesStore().all = [repository]
      },
    })
  ).html

describe('PlanHeader', () => {
  it('renders breadcrumb, title, badge row, and source links', async () => {
    const html = await renderHeader(
      createPlan({
        type: PlanType.FEATURE,
        priority: Priority.HIGH,
        scope: 'Frontend (dialogs, `toasts`), API',
        number: 55,
        title: 'Plan header component',
        path: 'implementation-plans/055_plan_header.md',
      })
    )

    expect(html).toContain('data-testid="plan-header"')
    expect(html).toContain('← Back to Index')
    expect(html).toContain('JuniMods/ImplPlanViewer')
    expect(html).toContain('#055')
    expect(html).toContain('Implementation Plan: Plan header component')
    expect(html).toContain('Feature')
    expect(html).toContain('High')
    expect(html.match(/plan-badge--scope/gu)).toHaveLength(2)
    expect(html).toContain('Frontend (dialogs, toasts)')
    expect(html).toContain('API')
    expect(html).toContain('GitHub file')
    expect(html).toContain('implementation-plans/055_plan_header.md')
  })

  it('shows a plan without a number', async () => {
    const html = await renderHeader(createPlan({ number: 0 }))

    expect(html).toContain('#---')
    expect(html).toContain('data-testid="plan-header-copy"')
  })

  it('links back to the list with its filters', async () => {
    const html = await renderHeader(createPlan(), '/JuniMods/ImplPlanViewer?type=feature')

    expect(html).toContain(`href="${BASE_PATH}JuniMods/ImplPlanViewer?type=feature"`)
  })

  it('uses only http(s) source links from the manifest', async () => {
    const withFallback = await renderHeader(createPlan({ sourceUrl: 'javascript:void 0' }))
    expect(withFallback).not.toContain('javascript:')
    expect(withFallback).toMatch(
      /href="https:\/\/github\.com\/JuniMods\/ImplPlanViewer\/blob\/main\/[^>]*data-testid="plan-header-source"/u
    )

    const withLink = await renderHeader(createPlan({ sourceUrl: 'https://example.com/plan' }))
    expect(withLink).toContain('href="https://example.com/plan"')
  })
})
