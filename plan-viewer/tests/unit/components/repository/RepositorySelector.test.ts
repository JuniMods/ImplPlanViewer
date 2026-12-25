import { createSSRApp, defineComponent, h, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { describe, expect, it } from 'vitest'

import RepositorySelector from '../../../../src/components/repository/RepositorySelector.vue'
import type { Repository } from '../../../../src/types'

const repositories: Repository[] = [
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
]

const renderSelector = async (items: Repository[], modelValue = ''): Promise<string> => {
  const root = defineComponent({
    components: { RepositorySelector },
    setup() {
      const value = ref(modelValue)
      return { items, value }
    },
    template: '<RepositorySelector v-model="value" :repositories="items" />',
  })

  const app = createSSRApp(root)
  return renderToString(app)
}

describe('RepositorySelector', () => {
  it('renders autocomplete options with repository plan counts', async () => {
    const html = await renderSelector(repositories, 'JuniMods/Beta')

    expect(html).toContain('data-testid="repository-select"')
    expect(html).toContain('JuniMods/Beta')
    expect(html).toContain('Alpha (2)')
    expect(html).toContain('Beta (5)')
    expect(html).toContain('title="JuniMods/Beta"')
  })

  it('names private repositories', async () => {
    const [alpha, beta] = repositories as [Repository, Repository]
    const html = await renderSelector([alpha, { ...beta, private: true }])

    expect(html).toContain('Alpha (2)')
    expect(html).toContain('Beta (5, private)')
  })

  it('connects each label and option list with its own field', async () => {
    const app = createSSRApp({
      render: () =>
        [1, 2].map((key) => h(RepositorySelector, { key, modelValue: '', repositories })),
    })
    const html = await renderToString(app)
    const getAll = (pattern: RegExp) => [...html.matchAll(pattern)].map(([, value]) => value)
    const fieldIds = getAll(/<input [^>]*?\bid="([^"]+)"/gu)
    const listIds = getAll(/<datalist [^>]*?\bid="([^"]+)"/gu)

    expect(new Set([...fieldIds, ...listIds]).size).toBe(4)
    expect(getAll(/<label [^>]*?\bfor="([^"]+)"/gu)).toEqual(fieldIds)
    expect(getAll(/<input [^>]*?\blist="([^"]+)"/gu)).toEqual(listIds)
  })

  it.each([
    ['beta', ['JuniMods/Beta']],
    ['2', ['JuniMods/Beta']],
    ['junimods/beta', ['JuniMods/Beta']],
    // Two repositories share this name, so the input must stay as typed.
    ['Alpha', []],
    ['Other/Alpha', []],
    ['missing', []],
  ])('resolves the input "%s" like the router does', async (modelValue, expected) => {
    const items = [
      ...repositories,
      { ...(repositories[0] as Repository), id: 3, fullName: 'Other/Alpha' },
    ]
    const updates: string[] = []

    await renderToString(
      createSSRApp(RepositorySelector, {
        repositories: items,
        modelValue,
        'onUpdate:modelValue': (value: string) => updates.push(value),
      })
    )

    expect(updates).toEqual(expected)
  })

  it('renders disabled state and empty placeholder when list is empty', async () => {
    const html = await renderSelector([])

    expect(html).toContain('placeholder="No repositories available"')
    expect(html).toContain('disabled')
    expect(html).toContain('No repositories available')
  })
})
