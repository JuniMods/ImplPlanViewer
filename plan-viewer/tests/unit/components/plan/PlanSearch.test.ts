import { describe, expect, it } from 'vitest'

import PlanSearch from '../../../../src/components/plan/PlanSearch.vue'
import { usePlansStore, useRepositoriesStore } from '../../../../src/stores'
import type { PlanMetadata } from '../../../../src/types'
import { createPlan } from '../../../support/createPlan'
import { createRepository } from '../../../support/createRepository'
import { renderWithRouter } from '../../../support/renderWithRouter'

const renderSearch = async (path = '/', plans: PlanMetadata[] = []): Promise<string> => {
  const { html } = await renderWithRouter(PlanSearch, {
    path,
    seed: () => {
      useRepositoriesStore().all = [
        createRepository(1, 'JuniMods/Alpha'),
        createRepository(2, 'JuniMods/Beta'),
      ]
      usePlansStore().byRepository = { 'JuniMods/Alpha': plans }
    },
  })
  return html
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

  const ALL = 'Search title, number, scope, and all sections'
  const WITHHELD = `${ALL} except objective, current state, and notes`

  it.each([
    ['all texts', false, '/', ALL],
    ['no withheld texts', true, '/', WITHHELD],
    ['only the shown list counts', true, '/JuniMods/Beta', ALL],
  ])('says what it searches: %s', async (_name, freeTextWithheld, path, hint) => {
    const html = await renderSearch(path, [
      createPlan(),
      createPlan({ number: 2, freeTextWithheld }),
    ])

    expect(html).toContain(`placeholder="${hint}"`)
    expect(html).toContain(`title="${hint}"`)
  })

  it('shows the active query and a button to clear it', async () => {
    const html = await renderSearch('/?q=docking')

    expect(html).toContain('value="docking"')
    expect(html).toContain('data-testid="plan-search-clear"')
    expect(html).toContain('aria-label="Clear search"')
  })
})
