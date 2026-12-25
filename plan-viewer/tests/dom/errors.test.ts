// @vitest-environment jsdom
import { createApp, defineComponent, h, nextTick, ref } from 'vue'
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'

import ErrorBoundary from '../../src/components/common/ErrorBoundary.vue'
import { useAppStatusStore, usePlansStore } from '../../src/stores'
import { loadPage } from '../../src/utils/loadPage'
import { createPlan } from '../support/createPlan'
import { createRepository } from '../support/createRepository'
import {
  click,
  get,
  getControl,
  isFocused,
  mountApp,
  press,
  query,
  settle,
} from '../support/mountApp'

// jsdom cannot load pages.
vi.mock('../../src/utils/loadPage', () => ({ loadPage: vi.fn() }))

const GARDEN = 'acme/garden'
const exists = (testId: string) => document.querySelector(`[data-testid="${testId}"]`) !== null

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

describe('ErrorBoundary', () => {
  const mountBoundary = () => {
    const isBroken = ref(true)
    const resetKey = ref('a')
    const onReset = vi.fn()
    const Section = defineComponent({
      setup: () => () => {
        if (isBroken.value) {
          throw new Error('Broken section')
        }
        return h('p', { 'data-testid': 'section' }, 'Fine')
      },
    })
    document.body.innerHTML = '<div id="app"></div>'
    const app = createApp(() =>
      h(ErrorBoundary, { resetKey: resetKey.value, onReset }, () => h(Section))
    )
    app.mount('#app')
    onTestFinished(() => app.unmount())
    return { isBroken, resetKey, onReset }
  }

  it('shows the section again after a retry and keeps the focus there', async () => {
    const { isBroken, onReset } = mountBoundary()
    await nextTick()
    expect(exists('error-boundary-fallback')).toBe(true)
    expect(console.error).toHaveBeenCalledWith(expect.any(String), new Error('Broken section'))
    expect(exists('section')).toBe(false)

    isBroken.value = false
    getControl('Try again').focus()
    await click(getControl('Try again'))

    expect(get('section').textContent).toBe('Fine')
    expect(exists('error-boundary-fallback')).toBe(false)
    expect(onReset).toHaveBeenCalledOnce()
    // The button that had the focus is gone.
    expect(isFocused(get('error-boundary'))).toBe(true)
  })

  it('shows the error again if the retry does not help', async () => {
    mountBoundary()
    await nextTick()

    await click(getControl('Try again'))

    expect(exists('error-boundary-fallback')).toBe(true)
  })

  it('tries again when it gets other content', async () => {
    const { isBroken, resetKey } = mountBoundary()
    await nextTick()
    isBroken.value = false
    await nextTick()
    expect(exists('error-boundary-fallback')).toBe(true)

    resetKey.value = 'b'
    await nextTick()

    expect(exists('section')).toBe(true)
  })
})

describe('errors in the app', () => {
  const openApp = (path = '/') =>
    mountApp({
      path,
      repositories: [createRepository(1, GARDEN)],
      plans: [1, 2].map((number) => createPlan({ repository: GARDEN, number })),
    })

  it('shows the next plan after one that cannot be rendered', async () => {
    await openApp()
    usePlansStore().byRepository[GARDEN]![0]!.successCriteria = null as never
    await click(getControl('Plan 1'))
    await vi.waitFor(() => get('error-boundary-fallback'))
    expect(query('h1').textContent).toBe('Unable to render plan details')

    await press('ArrowRight')

    expect(query('h1').textContent).toBe('Implementation Plan: Plan 2')
    expect(exists('error-boundary-fallback')).toBe(false)
  })

  it('replaces the page with the error and moves the focus there', async () => {
    await openApp()
    getControl('Plan 1').focus()

    useAppStatusStore().fail({ kind: 'load', target: '/ImplPlanViewer/acme/garden/001' })
    await settle()

    expect(query('h1').textContent).toBe('The page could not be loaded')
    expect(exists('home-view')).toBe(false)
    expect(isFocused(query('#main-content'))).toBe(true)
  })

  it('leaves the focus in the header, which stays', async () => {
    await openApp()
    get('theme-toggle').focus()

    useAppStatusStore().fail({ kind: 'load' })
    await settle()

    expect(isFocused(get('theme-toggle'))).toBe(true)
  })

  it('loads the page that failed on request, but not without a connection', async () => {
    const target = '/ImplPlanViewer/acme/garden/001'
    await openApp()
    useAppStatusStore().fail({ kind: 'load', target })
    await settle()

    vi.stubGlobal('navigator', { onLine: false })
    await click(getControl('Try again'))
    expect(loadPage).not.toHaveBeenCalled()
    expect(query('[role="status"]', get('error-view')).textContent).toContain('You are offline')

    vi.stubGlobal('navigator', { onLine: true })
    await click(getControl('Try again'))
    expect(loadPage).toHaveBeenCalledExactlyOnceWith(target)
    expect(query('[role="status"]', get('error-view')).textContent.trim()).toBe('')
  })

  it.each([
    ['another page', '/', '/acme/garden'],
    ['the page below the error', '/', '/'],
  ])('disappears on the way to %s', async (_name, from, to) => {
    const { router } = await openApp(from)
    useAppStatusStore().fail({ kind: 'load' })
    await settle()

    await router.push(to)
    await settle()

    expect(exists('error-view')).toBe(false)
    expect(exists('home-view')).toBe(true)
  })

  it('leads from the error back to the list', async () => {
    const { getAddress } = await openApp('/acme/garden/001')
    useAppStatusStore().fail({ kind: 'unexpected' })
    await settle()
    expect(query('h1').textContent).toBe('Something went wrong')

    await click(get('error-view-home-link'))
    await vi.waitFor(() => get('home-view'))

    expect(getAddress()).toBe('/?repo=all')
    expect(exists('error-view')).toBe(false)
  })

  describe('moves the focus to the heading of the list', () => {
    const goBack = async () => {
      get('error-view-home-link').focus()
      await click(get('error-view-home-link'))
      await vi.waitFor(() => get('home-view'))
      expect(isFocused(query('h1'))).toBe(true)
    }

    it('if the list was there before the error', async () => {
      await openApp()
      useAppStatusStore().fail({ kind: 'unexpected' })
      await settle()

      await goBack()
    })

    it('if the app started with the error', async () => {
      const loadData = vi.fn(() => Promise.resolve())
      loadData.mockRejectedValueOnce(new Error('No data'))
      await mountApp({ repositories: [createRepository(1, GARDEN)], loadData })
      expect(query('h1').textContent).toBe('Something went wrong')

      await goBack()
    })
  })
})
