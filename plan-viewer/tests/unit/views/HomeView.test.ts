import { describe, expect, it } from 'vitest'

import { usePlansStore, useRepositoriesStore } from '../../../src/stores'
import { PlanType, Priority } from '../../../src/types'
import HomeView from '../../../src/views/HomeView.vue'
import { createPlan } from '../../support/createPlan'
import { createRepository } from '../../support/createRepository'
import { renderWithRouter } from '../../support/renderWithRouter'

const repositories = [createRepository(1, 'JuniMods/Alpha'), createRepository(2, 'JuniMods/Beta')]

const plansByRepository = {
  'JuniMods/Alpha': [
    createPlan({
      repository: 'JuniMods/Alpha',
      number: 1,
      title: 'Alpha plan',
      type: PlanType.FEATURE,
      priority: Priority.HIGH,
      updatedAt: '2026-01-01T00:00:00Z',
    }),
  ],
  'JuniMods/Beta': [
    createPlan({
      repository: 'JuniMods/Beta',
      number: 1,
      title: 'Beta plan',
      type: PlanType.BUG_FIX,
      priority: Priority.MEDIUM,
      updatedAt: '2026-02-01T00:00:00Z',
    }),
  ],
}

const renderHomeView = async (path = '/', configure?: () => void): Promise<string> => {
  const { html } = await renderWithRouter(HomeView, {
    path,
    seed: () => {
      useRepositoriesStore().all = repositories
      usePlansStore().byRepository = plansByRepository
      configure?.()
    },
  })
  return html
}

const getPlanCount = (html: string): string | undefined =>
  /data-testid="plan-count"[^>]*>([^<]*)</u.exec(html)?.[1]?.trim()

const getPlanLinks = (html: string): (string | undefined)[] =>
  [...html.matchAll(/<a href="([^"]*)"[^>]*data-testid="plan-card-link"/gu)].map(([, href]) => href)

describe('HomeView', () => {
  it('renders repository, filters, sorting and plan grid', async () => {
    const html = await renderHomeView('/JuniMods/Alpha')

    expect(html).toContain('data-testid="home-view"')
    expect(html).toContain('id="plans"')
    expect(html).toContain('data-testid="error-boundary"')
    expect(html).toContain('data-testid="repository-card"')
    expect(html).toContain('data-testid="plan-filters"')
    expect(html).toContain('data-testid="plan-sort"')
    expect(html).toContain('data-testid="plan-grid"')
    expect(html).toContain('Alpha plan')
    expect(getPlanCount(html)).toBe('1 plan')
  })

  it('leaves repository selection and search to the header', async () => {
    const html = await renderHomeView()

    expect(html).not.toContain('data-testid="repository-select"')
    expect(html).not.toContain('data-testid="plan-search"')
  })

  it('links plans with the same number to their own repository', async () => {
    const html = await renderHomeView()

    expect(getPlanCount(html)).toBe('2 plans')
    // The plan of Beta was updated last.
    expect(getPlanLinks(html)).toEqual([
      '/ImplPlanViewer/JuniMods/Beta/001',
      '/ImplPlanViewer/JuniMods/Alpha/001',
    ])
    expect(html).toMatch(/plan-card__repository"[^>]*>JuniMods\/Beta<.*?>JuniMods\/Alpha</su)
    expect(html).not.toContain('data-testid="repository-card"')
  })

  it('follows the order of the address', async () => {
    expect(getPlanLinks(await renderHomeView('/?sort=updated-asc'))[0]).toContain('Alpha')
    expect(getPlanLinks(await renderHomeView('/?sort=priority-asc'))[0]).toContain('Beta')
  })

  it('does not blame filters for a repository without plans', async () => {
    const html = await renderHomeView('/JuniMods/Alpha', () => {
      usePlansStore().byRepository = { 'JuniMods/Alpha': [] }
    })

    expect(html).toContain('No plans yet')
    expect(html).toContain('No plans found in this repository yet.')
    expect(html).not.toContain('No plans match')
    expect(html).not.toContain('data-testid="home-view-error"')
    expect(getPlanCount(html)).toBe('0 plans')
  })

  it('names all repositories if none of them has plans', async () => {
    const html = await renderHomeView('/', () => {
      usePlansStore().byRepository = { 'JuniMods/Alpha': [], 'JuniMods/Beta': [] }
    })

    expect(html).toContain('No plans found in any repository yet.')
  })

  it('names repositories whose plans are missing', async () => {
    const seed = (): void => {
      usePlansStore().byRepository = { 'JuniMods/Alpha': plansByRepository['JuniMods/Alpha'] }
    }

    expect(await renderHomeView('/JuniMods/Beta', seed)).toContain(
      'No plans loaded for JuniMods/Beta.'
    )
    expect(await renderHomeView('/', seed)).toContain('No plans loaded for JuniMods/Beta.')
    expect(await renderHomeView('/JuniMods/Alpha', seed)).not.toContain('No plans loaded')
  })

  it('loads repository from route param and shows filtered empty state', async () => {
    const html = await renderHomeView('/JuniMods/Beta?q=not-present')

    expect(html).toContain('JuniMods/Beta repository')
    expect(html).toContain('No results')
    expect(html).toContain('No plans match the current filters.')
    expect(html).toContain('data-testid="plan-empty-state-clear"')
    expect(getPlanCount(html)).toBe('0 of 1 plan')
  })

  it('finds a plan by its title and marks the words', async () => {
    const html = await renderHomeView('/?q=plan+beta')

    expect(getPlanCount(html)).toBe('1 of 2 plans')
    expect(html.match(/<mark/gu)).toHaveLength(2)
  })

  it('links every card to its plan in the shown repository', async () => {
    const html = await renderHomeView('/JuniMods/Beta')

    expect(getPlanLinks(html)).toEqual(['/ImplPlanViewer/JuniMods/Beta/001'])
  })
})
