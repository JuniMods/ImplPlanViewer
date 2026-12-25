import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { describe, expect, it } from 'vitest'

import ScopeImpactMap from '../../../../src/components/detail/ScopeImpactMap.vue'
import type { ProposedChange, ScopeArea } from '../../../../src/types'

const createArea = (name: string, area: Partial<ScopeArea> = {}): ScopeArea => ({
  name,
  source: 'heading',
  mentions: 1,
  ...area,
})

const createChange = (heading: string): ProposedChange => ({ heading, what: '', why: '', how: '' })

const renderMap = (scopeAreas: ScopeArea[], changes: ProposedChange[] = []): Promise<string> =>
  renderToString(createSSRApp(ScopeImpactMap, { scopeAreas, changes }))

/** What a screen reader gets, without symbols that are hidden from it. */
const getText = (html: string): string =>
  html
    .replace(/<span[^>]*aria-hidden="true"[^>]*>[^<]*<\/span>/gu, '')
    .replace(/<[^>]*>/gu, ' ')
    .replace(/\s+/gu, ' ')
    .trim()

describe('ScopeImpactMap', () => {
  it('names the kind of change and the mentions of every area as text', async () => {
    const html = await renderMap([
      createArea('Compost'),
      createArea('Old pond', { changeType: 'remove' }),
      createArea('Fence', { changeType: 'modify' }),
      createArea('Lamp', { changeType: 'add' }),
      createArea('Shed', { changeType: 'add', mentions: 3 }),
    ])

    expect(getText(html)).toBe(
      'Scope Impact Map 5 areas. The kind of change is derived from the wording of the plan. ' +
        'Add (2) Shed 3 mentions Lamp 1 mention ' +
        'Modify (1) Fence 1 mention ' +
        'Remove (1) Old pond 1 mention ' +
        'Kind of change unknown (1) Compost 1 mention'
    )
  })

  it('shows only the groups that the plan has', async () => {
    const html = await renderMap([createArea('Compost')])

    expect(html).toContain('data-testid="scope-impact-map-unknown"')
    expect(html).not.toMatch(/data-testid="scope-impact-map-(?:add|modify|remove|empty)"/u)
  })

  it('keeps the list semantics that Safari drops without list markers', async () => {
    expect(await renderMap([createArea('Compost')])).toMatch(/<ul[^>]* role="list"/u)
  })

  it('makes only areas selectable that belong to a change', async () => {
    const html = await renderMap(
      [createArea('Shed'), createArea('client', { source: 'frontmatter' })],
      [createChange('`Shed` (roof, door)')]
    )

    expect(html.match(/<button[^>]*>[^<]*<\/button>/gu)?.map(getText)).toEqual(['Shed'])
    expect(getText(html)).toContain('Select an underlined area to open its change.')
    expect(getText(html)).toContain('client 1 mention')
  })

  it('offers no selection if no area belongs to a change', async () => {
    const html = await renderMap([createArea('client', { source: 'frontmatter' })])

    expect(html).not.toContain('<button')
    expect(html).not.toContain('Select an')
  })

  it('says so if the plan names no areas', async () => {
    const html = await renderMap([])

    expect(html).toContain('data-testid="scope-impact-map-empty"')
    expect(html).not.toContain('<ul')
  })
})
