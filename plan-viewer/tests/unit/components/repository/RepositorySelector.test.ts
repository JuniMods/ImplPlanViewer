import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { describe, expect, it } from 'vitest'

import RepositorySelector from '../../../../src/components/repository/RepositorySelector.vue'
import type { Repository } from '../../../../src/types'
import { createRepository } from '../../../support/createRepository'

const alpha = createRepository(1, 'JuniMods/Alpha', { planCount: 2 })
const beta = createRepository(2, 'JuniMods/Beta', { planCount: 5, private: true })

const renderSelector = (repositories: Repository[], selected: Repository | null = null) =>
  renderToString(createSSRApp(RepositorySelector, { repositories, selected }))

const getSelected = (html: string): string | undefined =>
  /<option value="([^"]*)"[^>]* selected/u.exec(html)?.[1]

describe('RepositorySelector', () => {
  it('offers all repositories together and each one with its plan count', async () => {
    const html = await renderSelector([alpha, beta])

    expect(html).toContain('data-testid="repository-select"')
    expect(html).toContain('All repositories (7)')
    expect(html).toContain('JuniMods/Alpha (2)')
    expect(html).toContain('JuniMods/Beta (5, private)')
  })

  it('shows the selection', async () => {
    expect(getSelected(await renderSelector([alpha, beta]))).toBe('all')

    const html = await renderSelector([alpha, beta], beta)
    expect(getSelected(html)).toBe('JuniMods/Beta')
    expect(html).toContain('title="JuniMods/Beta"')
  })

  it('tells repositories with the same name apart', async () => {
    const html = await renderSelector([alpha, createRepository(3, 'Other/Alpha')])

    expect(html).toContain('>JuniMods/Alpha (2)<')
    expect(html).toContain('>Other/Alpha (1)<')
  })

  it('connects each label with its own field', async () => {
    const html = await renderToString(
      createSSRApp({
        render: () =>
          [1, 2].map((key) =>
            h(RepositorySelector, { key, selected: null, repositories: [alpha, beta] })
          ),
      })
    )
    const getAll = (pattern: RegExp) => [...html.matchAll(pattern)].map(([, value]) => value)
    const fieldIds = getAll(/<select [^>]*?\bid="([^"]+)"/gu)

    expect(new Set(fieldIds).size).toBe(2)
    expect(getAll(/<label [^>]*?\bfor="([^"]+)"/gu)).toEqual(fieldIds)
  })

  it('is disabled without repositories', async () => {
    const html = await renderSelector([])

    expect(html).toMatch(/<select [^>]*disabled/u)
    expect(html).toContain('No repositories available')
  })
})
