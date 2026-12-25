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
} from '../support/mountApp'

const GARDEN = 'acme/garden'
const KITCHEN = 'acme/kitchen'

const repositories = [createRepository(1, GARDEN), createRepository(2, KITCHEN)]
const plans = [
  createPlan({
    repository: GARDEN,
    number: 1,
    title: 'Paint the shed',
    type: 'feature',
    priority: 'high',
    scope: 'Shed',
    completionPercentage: 75,
  }),
  createPlan({
    repository: GARDEN,
    number: 2,
    title: 'Repair the pump',
    type: 'bug fix',
    priority: 'low',
    scope: 'Pond',
    completionPercentage: 20,
  }),
  createPlan({
    repository: KITCHEN,
    number: 1,
    title: 'Sort the spices',
    type: 'feature',
    priority: 'low',
    scope: 'Shelves',
    completionPercentage: 100,
  }),
]

const openList = (path = '/') => mountApp({ path, repositories, plans })

const getTitles = (): string[] =>
  [...document.querySelectorAll('[data-testid="plan-card-link"]')]
    .map((link) => link.textContent.trim())
    .sort()

const ALL_TITLES = ['Paint the shed', 'Repair the pump', 'Sort the spices']

describe('plan cards', () => {
  it('opens the plan that was clicked', async () => {
    const { getAddress } = await openList()

    await click(getControl('Repair the pump'))
    await vi.waitFor(() => get('plan-header'))

    expect(getAddress()).toBe('/acme/garden/002')
    expect(query('h1').textContent).toBe('Implementation Plan: Repair the pump')
    expect(document.title).toBe('Repair the pump – acme/garden')
    expect(document.querySelector('[data-testid="home-view"]')).toBeNull()
  })

  it('opens the right plan if two plans have the same number', async () => {
    await mountApp({
      repositories,
      plans: ['Paint the shed', 'Repair the pump'].map((title, index) =>
        createPlan({ repository: GARDEN, number: 1, id: `acme-garden-1-${index}`, title })
      ),
    })

    await click(getControl('Repair the pump'))
    await vi.waitFor(() => get('plan-header'))

    expect(query('h1').textContent).toBe('Implementation Plan: Repair the pump')
  })
})

describe('filters', () => {
  it.each([
    ['plan-filters-types', 'feature', '/?repo=all&type=feature', 'Repair the pump'],
    ['plan-filters-priorities', 'low', '/?repo=all&priority=low', 'Paint the shed'],
  ])('shows only matching plans after a click in %s', async (group, name, address, hidden) => {
    const { getAddress } = await openList()
    const chip = getControl(name, get(group))

    await click(chip)
    expect(getTitles()).toEqual(ALL_TITLES.filter((title) => title !== hidden))
    expect(getAddress()).toBe(address)
    expect(chip.getAttribute('aria-pressed')).toBe('true')
    expect(get('plan-filters-count').textContent).toBe('1')
    expect(get('plan-count').textContent.trim()).toBe('2 of 3 plans')

    await click(chip)
    expect(getTitles()).toEqual(ALL_TITLES)
    expect(chip.getAttribute('aria-pressed')).toBe('false')
  })

  it('combines values of one filter and narrows down with another one', async () => {
    await openList()
    const types = get('plan-filters-types')

    await click(getControl('feature', types))
    await click(getControl('bug fix', types))
    expect(getTitles()).toEqual(ALL_TITLES)

    await click(getControl('high', get('plan-filters-priorities')))
    expect(getTitles()).toEqual(['Paint the shed'])
  })

  it('clears all filters from the panel and from the empty list', async () => {
    const { getAddress } = await openList('/?type=feature&priority=high&sort=number-asc')

    await click(getControl('Clear filters', get('plan-filters')))
    expect(getAddress()).toBe('/?repo=all&sort=number-asc')
    expect(getTitles()).toEqual(ALL_TITLES)
    expect((getControl('Clear filters') as HTMLButtonElement).disabled).toBe(true)

    await click(getControl('refactor', get('plan-filters-types')))
    expect(getTitles()).toEqual([])
    await click(get('plan-empty-state-clear'))
    expect(getTitles()).toEqual(ALL_TITLES)
  })

  it('sorts by the selected order', async () => {
    const { getAddress } = await openList()
    const select = get<HTMLSelectElement>('plan-sort')

    select.value = 'progress-asc'
    select.dispatchEvent(new Event('change'))
    await vi.waitFor(() => expect(getAddress()).toBe('/?repo=all&sort=progress-asc'))

    const titles = [...document.querySelectorAll('[data-testid="plan-card-link"]')]
    expect(titles.map((link) => link.textContent.trim())).toEqual([
      'Repair the pump',
      'Paint the shed',
      'Sort the spices',
    ])
  })
})

describe('scope filter', () => {
  const getField = () => query<HTMLInputElement>('#plan-filters-scope-input')

  it('adds the entered scope with Enter and removes it with a click', async () => {
    const { getAddress } = await openList()
    getField().focus()

    await enter(getField(), ' pond ')
    const event = await press('Enter')

    expect(event.defaultPrevented).toBe(true)
    expect(getAddress()).toBe('/?repo=all&scope=pond')
    expect(getTitles()).toEqual(['Repair the pump'])
    expect(getField().value).toBe('')

    await click(getControl(/^Remove scope pond/u))
    expect(getTitles()).toEqual(ALL_TITLES)
  })

  it('removes only the scope that was clicked', async () => {
    const { getAddress } = await openList('/?scope=pond&scope=shed')
    expect(getTitles()).toEqual(['Paint the shed', 'Repair the pump'])

    await click(getControl(/^Remove scope pond/u))

    expect(getAddress()).toBe('/?repo=all&scope=shed')
    expect(getTitles()).toEqual(['Paint the shed'])
  })

  it('adds the entered scope with the button, but not a second time', async () => {
    const { getAddress } = await openList()
    const button = getControl('Add') as HTMLButtonElement
    expect(button.disabled).toBe(true)

    for (const scope of ['pond', 'POND']) {
      await enter(getField(), scope)
      await click(button)
    }

    expect(getAddress()).toBe('/?repo=all&scope=pond')
  })

  // Safari ends the composition before it reports the key and only marks it with the code 229.
  it.each([{ isComposing: true }, { keyCode: 229 }])(
    'leaves Enter to an input method: %o',
    async (options) => {
      const { getAddress } = await openList()
      getField().focus()
      await enter(getField(), 'pond')

      const event = await press('Enter', options)

      expect(event.defaultPrevented).toBe(false)
      expect(getAddress()).toBe('/?repo=all')
      expect(getField().value).toBe('pond')
    }
  )
})

describe('completion filter', () => {
  const getRange = (end: 'min' | 'max') =>
    query<HTMLInputElement>(`#plan-filters-completion-${end}`)
  const getValues = () => [getRange('min').value, getRange('max').value]

  it('filters after a short pause, and one end pushes the other one along', async () => {
    const { getAddress } = await openList()
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })

    await enter(getRange('max'), '80')
    await enter(getRange('min'), '90')
    expect(getValues()).toEqual(['90', '90'])
    expect(getAddress()).toBe('/?repo=all')

    await enter(getRange('max'), '70')
    expect(getValues()).toEqual(['70', '70'])
    await enter(getRange('max'), '80')

    await vi.advanceTimersByTimeAsync(300)
    vi.useRealTimers()
    await vi.waitFor(() => expect(getTitles()).toEqual(['Paint the shed']))
    expect(getAddress()).toBe('/?repo=all&completionMin=70&completionMax=80')
  })

  // Without an applied range, the address says nothing new when the filters are cleared.
  it.each([
    ['an applied', '/?completionMin=30', ['30', '100']],
    ['no applied', '/?type=feature', ['0', '100']],
  ])('is reset with %s range, even while it is dragged', async (_name, path, values) => {
    const { getAddress } = await openList(path)
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    expect(getValues()).toEqual(values)

    await enter(getRange('max'), '60')
    await click(getControl('Clear filters'))
    expect(getValues()).toEqual(['0', '100'])

    await vi.advanceTimersByTimeAsync(1000)
    expect(getValues()).toEqual(['0', '100'])
    expect(getAddress()).toBe('/?repo=all')
  })
})

describe('search field', () => {
  const getField = () => get<HTMLInputElement>('plan-search-input')

  it('searches after a short pause and at once with Enter', async () => {
    await openList()
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    getField().focus()

    await enter(getField(), 'shed')
    expect(getTitles()).toEqual(ALL_TITLES)
    await vi.advanceTimersByTimeAsync(300)
    expect(getTitles()).toEqual(['Paint the shed'])
    expect(query('mark').textContent.toLowerCase()).toBe('shed')

    await enter(getField(), 'spices')
    await press('Enter')
    expect(getTitles()).toEqual(['Sort the spices'])
    expect(isFocused(getField())).toBe(true)
  })

  it.each([{ isComposing: true }, { keyCode: 229 }])(
    'leaves Enter to an input method: %o',
    async (options) => {
      const { getAddress } = await openList('/acme/garden/001')
      getField().focus()
      await enter(getField(), 'pump')

      await press('Enter', options)
      expect(getAddress()).toBe('/acme/garden/001')

      await press('Enter')
      expect(getAddress()).toBe('/acme/garden?q=pump')
      await vi.waitFor(() => expect(getTitles()).toEqual(['Repair the pump']))
      // Whoever types stays in the field, although another page appears.
      expect(isFocused(getField())).toBe(true)
    }
  )

  it('is reached with "/" and emptied with its button, which keeps the focus', async () => {
    const { getAddress } = await openList('/?q=shed')
    expect(isFocused(getField())).toBe(false)

    const event = await press('/')
    expect(event.defaultPrevented).toBe(true)
    expect(isFocused(getField())).toBe(true)
    // Typing replaces the text.
    expect([getField().selectionStart, getField().selectionEnd]).toEqual([0, 4])
    expect((await press('/')).defaultPrevented).toBe(false)

    getControl('Clear search').focus()
    await click(getControl('Clear search'))
    expect(getField().value).toBe('')
    expect(isFocused(getField())).toBe(true)
    expect(getAddress()).toBe('/?repo=all')
    expect(getTitles()).toEqual(ALL_TITLES)
  })
})

describe('repository selection', () => {
  const select = async (value: string) => {
    const field = get<HTMLSelectElement>('repository-select')
    field.value = value
    field.dispatchEvent(new Event('change'))
    await vi.waitFor(() => expect(get<HTMLSelectElement>('repository-select').value).toBe(value))
  }

  it('shows the plans of the selected repository and keeps the filters', async () => {
    const { getAddress } = await openList('/?type=feature')

    await select(KITCHEN)
    await vi.waitFor(() => expect(getTitles()).toEqual(['Sort the spices']))
    expect(getAddress()).toBe('/acme/kitchen?type=feature')
    expect(get('repository-card').textContent).toContain(KITCHEN)

    await select('all')
    await vi.waitFor(() => expect(getTitles()).toEqual(['Paint the shed', 'Sort the spices']))
    expect(document.querySelector('[data-testid="repository-card"]')).toBeNull()
  })

  it('never shows the plans of the previous list on the next page', async () => {
    const { router } = await openList('/acme/garden')
    const shown: string[][] = []
    const observer = new MutationObserver(() => shown.push(getTitles()))
    observer.observe(document.body, { childList: true, subtree: true, characterData: true })

    await router.push('/acme/garden/001')
    await vi.waitFor(() => get('plan-header'))
    await router.push('/acme/kitchen')
    await vi.waitFor(() => expect(getTitles()).toEqual(['Sort the spices']))
    observer.disconnect()

    expect(new Set(shown.map((titles) => titles.join()))).toEqual(new Set(['', 'Sort the spices']))
  })
})
