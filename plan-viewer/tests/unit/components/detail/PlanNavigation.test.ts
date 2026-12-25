import { describe, expect, it } from 'vitest'

import PlanNavigation from '../../../../src/components/detail/PlanNavigation.vue'
import type { Repository } from '../../../../src/types'
import { createPlan } from '../../../support/createPlan'
import { renderWithRouter } from '../../../support/renderWithRouter'

const plans = [
  createPlan({ id: '61', number: 0, title: 'Store contracts' }),
  createPlan({ id: '62', number: 0, title: 'Metadata footer' }),
  createPlan({ id: '63', number: 0, title: 'Notes refinements' }),
]

const repository = {
  id: 7,
  name: 'ImplPlanViewer',
  fullName: 'JuniMods/ImplPlanViewer',
} as Repository

const renderNavigation = async (currentIndex: number): Promise<string> =>
  (await renderWithRouter(PlanNavigation, { props: { repository, plans, currentIndex } })).html

describe('PlanNavigation', () => {
  it('renders previous and next links for plans around the current item', async () => {
    const html = await renderNavigation(1)

    expect(html).toContain('data-testid="plan-navigation"')
    expect(html).toContain('data-testid="plan-navigation-prev"')
    expect(html).toContain('← Prev: Store contracts')
    expect(html).toContain('href="/ImplPlanViewer/JuniMods/ImplPlanViewer/61"')
    expect(html).toContain('data-testid="plan-navigation-next"')
    expect(html).toContain('Next: Notes refinements →')
    expect(html).toContain('href="/ImplPlanViewer/JuniMods/ImplPlanViewer/63"')
    expect(html).toContain('Plan 2 of 3')
    expect(html).toContain('Use ← and → keys to navigate')
  })

  it('disables the missing direction at both ends of the list', async () => {
    const first = await renderNavigation(0)
    expect(first).toContain('data-testid="plan-navigation-prev-disabled"')
    expect(first).toContain('data-testid="plan-navigation-next"')

    const last = await renderNavigation(2)
    expect(last).toContain('data-testid="plan-navigation-prev"')
    expect(last).toContain('data-testid="plan-navigation-next-disabled"')
  })

  it('falls back to disabled controls when the current plan is missing', async () => {
    const html = await renderNavigation(-1)

    expect(html).toContain('data-testid="plan-navigation-prev-disabled"')
    expect(html).toContain('data-testid="plan-navigation-next-disabled"')
    expect(html).toContain('Plan not in current list')
  })
})
