// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'

import { createPlan } from '../support/createPlan'
import { createRepository } from '../support/createRepository'
import {
  click,
  enter,
  get,
  getControl,
  isFocused,
  mountApp,
  press,
  query,
  settle,
} from '../support/mountApp'

const GARDEN = 'acme/garden'

const openPlan = async (path = '/acme/garden/002') => {
  const app = await mountApp({
    path,
    repositories: [createRepository(1, GARDEN)],
    plans: [1, 2, 3].map((number) => createPlan({ repository: GARDEN, number })),
  })
  await vi.waitFor(() => query('h1'))
  return app
}

const getTitle = () => query('h1').textContent

describe('keys on the page of a plan', () => {
  it('leads to the previous and next plan and stops at both ends', async () => {
    const { getAddress } = await openPlan()

    await press('ArrowLeft')
    expect(getAddress()).toBe('/acme/garden/001')
    expect(getTitle()).toBe('Implementation Plan: Plan 1')
    // Otherwise nobody would hear that the text of the title changed.
    expect(isFocused(query('h1'))).toBe(true)

    await press('ArrowLeft')
    expect(getAddress()).toBe('/acme/garden/001')

    await press('ArrowRight')
    await press('ArrowRight')
    await press('ArrowRight')
    expect(getAddress()).toBe('/acme/garden/003')
  })

  it('leads back to the list with its filters', async () => {
    const { router, getAddress } = await openPlan('/?type=feature&q=plan&sort=number-desc')
    await router.push('/acme/garden/002')
    await settle()

    await press('Escape')

    expect(getAddress()).toBe('/?repo=all&type=feature&q=plan&sort=number-desc')
  })

  it('leads to the repository of a plan that was opened directly', async () => {
    const { getAddress } = await openPlan()

    await press('Escape')

    expect(getAddress()).toBe('/acme/garden')
  })

  it('leaves the keys to a field that somebody types in', async () => {
    const { getAddress } = await openPlan()
    get('plan-search-input').focus()

    for (const key of ['ArrowLeft', 'ArrowRight', 'Escape']) {
      expect((await press(key)).defaultPrevented).toBe(false)
    }

    expect(getAddress()).toBe('/acme/garden/002')
  })
})

describe('links on the page of a plan', () => {
  it('leads to the neighbours and back', async () => {
    const { getAddress } = await openPlan()

    await click(get('plan-navigation-next'))
    expect(getAddress()).toBe('/acme/garden/003')
    expect((get('plan-navigation-next-disabled') as HTMLButtonElement).disabled).toBe(true)

    await click(get('plan-navigation-prev'))
    expect(getAddress()).toBe('/acme/garden/002')

    await click(get('plan-header-back'))
    expect(getAddress()).toBe('/acme/garden')
  })

  it('opens a section and keeps the search text that was not applied yet', async () => {
    const { getAddress } = await openPlan()
    await enter(get<HTMLInputElement>('plan-search-input'), 'shed')

    await click(getControl('Testing'))

    expect(getAddress()).toBe('/acme/garden/002#plan-testing')
    expect(query('#plan-testing').contains(document.activeElement)).toBe(true)
    expect(get<HTMLInputElement>('plan-search-input').value).toBe('shed')
  })
})

describe('the list of areas', () => {
  it('opens the change of the selected area and continues there with the keyboard', async () => {
    const createChange = (heading: string) => ({ heading, what: 'Add it', why: '', how: '' })
    await mountApp({
      path: '/acme/garden/001',
      repositories: [createRepository(1, GARDEN)],
      plans: [
        createPlan({
          repository: GARDEN,
          proposedChanges: [createChange('Fence'), createChange('Pump')],
          scopeAreas: [
            { name: 'Fence', source: 'heading', mentions: 1 },
            { name: 'Pump', source: 'heading', mentions: 1 },
          ],
        }),
      ],
    })
    await vi.waitFor(() => query('h1'))
    const getChange = (number: number) =>
      query<HTMLDetailsElement>(`#plan-change-${number} details`)
    getChange(1).open = false
    getChange(2).open = false

    await click(getControl('Pump', get('scope-impact-map')))
    expect([getChange(1).open, getChange(2).open]).toEqual([false, true])
    expect(isFocused(query('summary', getChange(2)))).toBe(true)
    expect(Element.prototype.scrollIntoView).toHaveBeenCalledOnce()
    expect(vi.mocked(Element.prototype.scrollIntoView).mock.contexts).toEqual([
      query('#plan-change-2'),
    ])

    await click(getControl('Fence', get('scope-impact-map')))
    expect(getChange(1).open).toBe(true)
    expect(isFocused(query('summary', getChange(1)))).toBe(true)
  })
})

describe('copying the link', () => {
  const getStatus = () => query('.plan-header__copy-status').textContent.trim()

  it('says that it worked, until another plan is shown', async () => {
    await openPlan()
    const writeText = vi.fn(() => Promise.resolve())
    vi.stubGlobal('navigator', { clipboard: { writeText } })

    await click(get('plan-header-copy'))
    expect(writeText).toHaveBeenCalledExactlyOnceWith(window.location.href)
    expect(getStatus()).toBe('Link copied.')

    await press('ArrowRight')
    expect(getStatus()).toBe('')
  })

  it.each([
    ['refuses it', { clipboard: { writeText: () => Promise.reject(new Error('denied')) } }],
    ['has no clipboard', {}],
  ])('says that it failed if the browser %s', async (_name, navigator) => {
    await openPlan()
    vi.stubGlobal('navigator', navigator)

    await click(get('plan-header-copy'))

    expect(getStatus()).toBe('Unable to copy link.')
  })
})
