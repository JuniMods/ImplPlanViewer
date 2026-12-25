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
    expect(html).not.toContain('data-testid="data-notices"')
    expect(getPlanCount(html)).toBe('0 plans')
  })

  it('names all repositories if none of them has plans', async () => {
    const html = await renderHomeView('/', () => {
      usePlansStore().byRepository = { 'JuniMods/Alpha': [], 'JuniMods/Beta': [] }
    })

    expect(html).toContain('No plans found in any repository yet.')
  })

  describe('when plans are missing', () => {
    const failBeta = (): void => {
      useRepositoriesStore().all = [
        repositories[0]!,
        createRepository(2, 'JuniMods/Beta', { planCount: 0, loadStatus: 'failed' }),
      ]
      usePlansStore().byRepository = { ...plansByRepository, 'JuniMods/Beta': [] }
      usePlansStore().validationByRepository = {
        'JuniMods/Beta': { errors: ['See the job of this repository.'], warnings: [] },
      }
    }

    it('names failed repositories in every list that contains them', async () => {
      for (const path of ['/', '/JuniMods/Beta']) {
        const html = await renderHomeView(path, failBeta)
        expect(html).toMatch(/failed-repositories.*JuniMods\/Beta.*could not be loaded/su)
        expect(html).not.toContain('See the job of this repository.')
      }
      expect(await renderHomeView('/JuniMods/Alpha', failBeta)).not.toContain('data-notices')
    })

    it('does not call a failed repository empty or blame the filters', async () => {
      const html = await renderHomeView('/JuniMods/Beta?q=shed', failBeta)

      expect(html).toContain('Plans not available')
      expect(html).toContain('Not loaded')
      expect(html).not.toContain('No plans yet')
      expect(html).not.toContain('No plans match')
      expect(html).not.toContain('data-testid="plan-empty-state-clear"')
    })

    it('lists what the pipeline and the app left out, but not the warnings of single plans', async () => {
      const seed = (): void => {
        const store = usePlansStore()
        const { path } = plansByRepository['JuniMods/Alpha'][0]!
        store.validationByRepository = {
          'JuniMods/Alpha': {
            errors: ['implementation-plans/7_shed.md: Binary file'],
            warnings: [`${path}: Type is unknown`, 'All files: no dates'],
          },
        }
        store.issues = [
          { repository: 'JuniMods/Beta', message: 'beta.json: plans[3].title is empty' },
          { repository: null, message: 'other.json: is unknown' },
          { repository: 'JuniMods/Removed', message: 'repositories.json: is invalid' },
        ]
      }

      const all = await renderHomeView('/', seed)
      expect(all).toContain('missing or incomplete (5)')
      expect(all).not.toContain('Type is unknown')

      const alpha = await renderHomeView('/JuniMods/Alpha', seed)
      for (const text of ['Binary file', 'no dates', 'other.json', 'repositories.json']) {
        expect(alpha).toContain(text)
      }
      expect(alpha).not.toContain('beta.json')
    })

    it('says how to start if there is no repository at all', async () => {
      const html = await renderHomeView('/', () => {
        useRepositoriesStore().all = []
        usePlansStore().byRepository = {}
      })

      expect(html).toContain('No repositories yet')
      expect(html).toContain('How to add plans')
    })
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
