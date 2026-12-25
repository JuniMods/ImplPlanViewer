import { describe, expect, it } from 'vitest'

import PlanSort from '../../../../src/components/plan/PlanSort.vue'
import { PLAN_SORTS } from '../../../../src/types'
import { renderWithRouter } from '../../../support/renderWithRouter'

const getSelected = (html: string): string | undefined =>
  /<option value="([^"]*)"[^>]* selected/u.exec(html)?.[1]

describe('PlanSort', () => {
  it('offers every order in a labelled field', async () => {
    const { html } = await renderWithRouter(PlanSort)

    const [, id] = /<label [^>]*for="([^"]+)"/u.exec(html) ?? []
    expect(html).toMatch(new RegExp(`<select [^>]*id="${id}"`, 'u'))
    expect([...html.matchAll(/<option value="([^"]*)"/gu)].map(([, value]) => value)).toEqual([
      ...PLAN_SORTS,
    ])
  })

  it('shows the order of the address, by default the last updated plans first', async () => {
    expect(getSelected((await renderWithRouter(PlanSort)).html)).toBe('updated-desc')
    expect(
      getSelected((await renderWithRouter(PlanSort, { path: '/?sort=priority-desc' })).html)
    ).toBe('priority-desc')
  })
})
