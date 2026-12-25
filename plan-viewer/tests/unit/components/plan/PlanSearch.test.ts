import { createPinia } from 'pinia'
import { createSSRApp, defineComponent } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { describe, expect, it } from 'vitest'

import PlanSearch from '../../../../src/components/plan/PlanSearch.vue'
import { useFiltersStore } from '../../../../src/stores'

const renderSearch = async (query = ''): Promise<string> => {
  const root = defineComponent({
    components: { PlanSearch },
    setup() {
      useFiltersStore().setSearchQuery(query)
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

  it('shows the active query and a button to clear it', async () => {
    const html = await renderSearch('docking')

    expect(html).toContain('value="docking"')
    expect(html).toContain('data-testid="plan-search-clear"')
    expect(html).toContain('aria-label="Clear search"')
  })
})
