import { describe, expect, it } from 'vitest'

import AppHeader from '../../../src/components/common/AppHeader.vue'
import { useRepositoriesStore } from '../../../src/stores'
import type { RepositoriesManifest } from '../../../src/types'
import { BASE_PATH, renderWithRouter } from '../../support/renderWithRouter'

const repositoriesManifest: RepositoriesManifest = {
  version: '1.0.0',
  generatedAt: '2026-01-01T00:00:00.000Z',
  totalRepositories: 2,
  repositories: [
    {
      id: 1,
      name: 'Alpha',
      fullName: 'JuniMods/Alpha',
      description: null,
      htmlUrl: 'https://github.com/JuniMods/Alpha',
      defaultBranch: 'main',
      private: false,
      archived: false,
      disabled: false,
      topics: [],
      planCount: 2,
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 2,
      name: 'Beta',
      fullName: 'JuniMods/Beta',
      description: null,
      htmlUrl: 'https://github.com/JuniMods/Beta',
      defaultBranch: 'main',
      private: false,
      archived: false,
      disabled: false,
      topics: [],
      planCount: 5,
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
  ],
}

const renderHeader = async (loadRepositories = true, path = '/'): Promise<string> => {
  const { html } = await renderWithRouter(AppHeader, {
    path,
    seed: () => {
      if (loadRepositories) {
        useRepositoriesStore().loadRepositories(repositoriesManifest)
      }
    },
  })
  return html
}

describe('AppHeader', () => {
  it('renders brand, navigation, global search, theme toggle, and source link', async () => {
    const html = await renderHeader()

    expect(html).toContain('Implementation Plan Viewer')
    expect(html).toContain('Home')
    expect(html).toContain('Plans')
    expect(html).toContain('data-testid="repository-select"')
    expect(html).toContain('Beta (5)')
    expect(html).toContain('Alpha (2)')
    expect(html).toContain('data-testid="plan-search-input"')
    expect(html).toContain('data-testid="theme-toggle"')
    expect(html).toContain('https://github.com/JuniMods/ImplPlanViewer')
    expect(html).toContain('Open project source on GitHub (opens in a new tab)')
  })

  it('shows empty-state selector option when no repositories are loaded', async () => {
    const html = await renderHeader(false)

    expect(html).toContain('No repositories available')
    expect(html).toContain('disabled')
  })

  it('names the home link like its visible text', async () => {
    const brand = /<a [^>]*app-header__brand[^>]*>/u.exec(await renderHeader())?.[0]

    expect(brand).toBeDefined()
    expect(brand).not.toContain('aria-label')
  })

  it('links to the overview and the current list below the base path', async () => {
    const html = await renderHeader()
    const hrefs = [...html.matchAll(/<a [^>]*?href="([^"]*)"/gu)].map((match) => match[1])

    expect(hrefs.slice(0, 3)).toEqual([BASE_PATH, BASE_PATH, `${BASE_PATH}?repo=all`])

    const filtered = await renderHeader(true, '/junimods/beta?type=feature&q=shed')
    expect(filtered).toContain(`href="${BASE_PATH}JuniMods/Beta?type=feature&amp;q=shed"`)
  })

  it.each([
    ['/?repo=all', ['Plans']],
    ['/JuniMods/Beta?type=feature', ['Plans']],
    ['/404', []],
  ])('marks at most one link as the current page: %s', async (path, expected) => {
    const html = await renderHeader(true, path)
    const current = [...html.matchAll(/<a [^>]*aria-current="page"[^>]*>(.*?)<\/a>/gu)]

    expect(current.map(([, text]) => text?.replace(/<[^>]*>/gu, '').trim())).toEqual(expected)
  })

  it('shows repository and search of the address', async () => {
    const html = await renderHeader(true, '/?repo=beta&q=shed')

    expect(html).toMatch(/<option value="JuniMods\/Beta"[^>]* selected/u)
    expect(html).toMatch(/<input [^>]*value="shed"/u)
  })
})
