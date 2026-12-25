import { createPinia } from 'pinia'
import { createSSRApp, defineComponent } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { describe, expect, it } from 'vitest'

import PlanSearch from '../../../../src/components/plan/PlanSearch.vue'
import { useFiltersStore, usePlansStore } from '../../../../src/stores'
import type { PlanMetadata } from '../../../../src/types'
import { createPlan } from '../../../support/createPlan'

const renderSearch = async (query = '', plans: PlanMetadata[] = []): Promise<string> => {
  const root = defineComponent({
    components: { PlanSearch },
    setup() {
      useFiltersStore().setSearchQuery(query)
      usePlansStore().$patch({
        byRepository: { 'JuniMods/Alpha': plans },
        currentRepository: 'JuniMods/Alpha',
      })
    },
    template: '<PlanSearch />',
  })

  return renderToString(createSSRApp(root).use(createPinia()))
}

describe('PlanSearch', () => {
  it('renders a labelled search field with its keyboard shortcut', async () => {
    const html = await renderSearch()

    expect(html).toContain('role="search"')
    expect(html).toMatch(/<label [^>]*for="plan-search-input"[^>]*>Search plans</u)
    expect(html).toMatch(/<input [^>]*id="plan-search-input"[^>]*aria-keyshortcuts="\/"/u)
    expect(html).toContain('>/</kbd>')
    expect(html).not.toContain('data-testid="plan-search-clear"')
  })

  it.each([
    ['all texts', false, 'Search title, objective, scope, or change areas'],
    ['no withheld objectives', true, 'Search title, scope, or change areas'],
  ])('says what it searches: %s', async (_name, freeTextWithheld, hint) => {
    const html = await renderSearch('', [createPlan(), createPlan({ number: 2, freeTextWithheld })])

    expect(html).toContain(`placeholder="${hint}"`)
    expect(html).toContain(`title="${hint}"`)
  })

  it('shows the active query and a button to clear it', async () => {
    const html = await renderSearch('docking')

    expect(html).toContain('value="docking"')
    expect(html).toContain('data-testid="plan-search-clear"')
    expect(html).toContain('aria-label="Clear search"')
  })
})
