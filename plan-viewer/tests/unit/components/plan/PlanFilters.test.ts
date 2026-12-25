import { describe, expect, it } from 'vitest'

import PlanFilters from '../../../../src/components/plan/PlanFilters.vue'
import { usePlansStore, useRepositoriesStore } from '../../../../src/stores'
import { createPlan } from '../../../support/createPlan'
import { createRepository } from '../../../support/createRepository'
import { renderWithRouter } from '../../../support/renderWithRouter'

const renderFilters = async (path = '/'): Promise<string> => {
  const { html } = await renderWithRouter(PlanFilters, {
    path,
    seed: () => {
      useRepositoriesStore().all = [
        createRepository(1, 'JuniMods/Alpha'),
        createRepository(2, 'JuniMods/Beta'),
      ]
      usePlansStore().byRepository = {
        'JuniMods/Alpha': [
          createPlan({ scope: 'Frontend, `stores`' }),
          createPlan({ scope: 'frontend' }),
        ],
        'JuniMods/Beta': [createPlan({ repository: 'JuniMods/Beta', scope: 'Backend' })],
      }
    },
  })
  return html
}

const getScopeOptions = (html: string): (string | undefined)[] =>
  [...html.matchAll(/<option value="([^"]*)"/gu)].map(([, value]) => value)

describe('PlanFilters', () => {
  it('renders type, priority, scope and completion controls', async () => {
    const html = await renderFilters()

    expect(html).toContain('data-testid="plan-filters"')
    expect(html).toContain('data-testid="plan-filters-types"')
    expect(html).toContain('data-testid="plan-filters-priorities"')
    expect(html).toContain('data-testid="plan-filters-scopes"')
    expect(html).toContain('data-testid="plan-filters-completion"')
    expect(html).toContain('plan-filters-completion-min')
    expect(html).toContain('plan-filters-completion-max')
  })

  it('suggests the single scopes of the shown plans once, without Markdown', async () => {
    expect(getScopeOptions(await renderFilters())).toEqual(['Backend', 'frontend', 'stores'])
    expect(getScopeOptions(await renderFilters('/JuniMods/Beta'))).toEqual(['Backend'])
  })

  it.each(['types', 'priorities', 'completion'])('names the group of %s controls', async (name) => {
    const html = await renderFilters()

    expect(html).toMatch(
      new RegExp(`role="group" aria-labelledby="(plan-filters-${name}-label)".*?<p id="\\1"`, 'u')
    )
  })

  it('shows the filters of the address', async () => {
    const html = await renderFilters(
      '/?type=feature&priority=high&scope=%60Frontend%60&completionMin=20&completionMax=80'
    )

    expect(html).toMatch(/data-testid="plan-filters-count"[^>]*>5</u)
    expect(html).toMatch(/Remove scope <\/span>Frontend <span aria-hidden="true"[^>]*>×</u)
    // Type, priority and scope
    expect(html.match(/plan-filters__chip--active/gu)).toHaveLength(3)
    expect(html).toMatch(/aria-pressed="true"[^>]*>\s*feature/u)
    expect(html).toMatch(/aria-pressed="true"[^>]*>\s*high/u)
    expect(html).toContain('Min 20%')
    expect(html).toContain('Max 80%')
  })
})
