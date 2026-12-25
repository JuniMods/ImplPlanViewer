import { createPinia, setActivePinia } from 'pinia'
import { createApp, effectScope, nextTick } from 'vue'
import { createMemoryHistory } from 'vue-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { usePlanList, useSearch } from '../../src/composables'
import { createAppRouter } from '../../src/router'
import { usePlansStore, useRepositoriesStore } from '../../src/stores'
import { selectPlans } from '../../src/utils/planSelection'
import { createPlan } from '../support/createPlan'
import { createRepository } from '../support/createRepository'
import { stubStorage } from '../support/stubStorage'

const NAMES = ['acme/alpha', 'acme/beta', 'orbit/alpha']
const alpha = createRepository(1, 'acme/alpha')
const beta = createRepository(2, 'acme/beta')

const scopes: { stop: () => void }[] = []

/** Starts the app like a browser that opens this address. */
const openApp = async (path: string) => {
  const pinia = createPinia()
  setActivePinia(pinia)
  useRepositoriesStore().all = NAMES.map((name, index) => createRepository(index + 1, name))
  usePlansStore().byRepository = Object.fromEntries(
    NAMES.map((repository) => [
      repository,
      [
        createPlan({ repository, number: 1, type: 'feature', title: `Shed of ${repository}` }),
        createPlan({ repository, number: 2, type: 'bug fix', title: `Roof of ${repository}` }),
      ],
    ])
  )

  const router = createAppRouter({ history: createMemoryHistory() })
  await router.push(path)

  const app = createApp({})
  app.use(pinia).use(router)
  const scope = effectScope()
  scopes.push(scope)
  const list = app.runWithContext(() => scope.run(usePlanList))
  const search = app.runWithContext(() => scope.run(useSearch))
  if (!list || !search) {
    throw new Error('The scope did not run.')
  }

  return {
    router,
    list,
    search,
    getAddress: () => router.currentRoute.value.fullPath,
    getTitles: () =>
      selectPlans(list.plans.value, list.options.value)
        .map(({ title }) => title)
        .sort(),
    getBackAddress: () => router.resolve(list.location.value).fullPath,
    go: async (delta: number) => {
      const done = new Promise<void>((resolve) => {
        const stop = router.afterEach(() => {
          stop()
          resolve()
        })
      })
      router.go(delta)
      await done
    },
  }
}

describe('plan list', () => {
  let storage: ReturnType<typeof stubStorage>

  beforeEach(() => {
    storage = stubStorage()
  })

  afterEach(() => {
    scopes.splice(0).forEach((scope) => scope.stop())
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it.each([
    ['/', '/?repo=all'],
    ['/?type=feature', '/?repo=all&type=feature'],
    // Old links
    ['/?repo=acme/beta', '/acme/beta'],
    ['/?repo=beta&type=feature&utm=mail#plans', '/acme/beta?type=feature&utm=mail#plans'],
    ['/1?repo=acme/beta', '/acme/beta'],
    ['/acme/alpha?repo=all', '/?repo=all'],
    // Names of repositories do not depend on upper and lower case either.
    ['/?repo=ALL&q=shed', '/?repo=all&q=shed'],
    ['/acme/alpha?repo=All', '/?repo=all'],
    ['/acme/alpha/1?repo=acme/beta&q=a', '/acme/alpha/001?q=a'],
    ['/?repo=', '/?repo=all'],
    ['/?repo=missing', '/404'],
    // Two repositories have this name.
    ['/?repo=alpha', '/404'],
  ])('leads %s to %s', async (path, expected) => {
    expect((await openApp(path)).getAddress()).toBe(expected)
  })

  it('shows the plans of all repositories or of the selected one', async () => {
    const { list, getTitles, getAddress } = await openApp('/')
    expect(getTitles()).toHaveLength(6)

    await list.selectRepository(beta)
    expect(getAddress()).toBe('/acme/beta')
    expect(getTitles()).toEqual(['Roof of acme/beta', 'Shed of acme/beta'])

    await list.selectRepository(null)
    expect(getAddress()).toBe('/?repo=all')
    expect(getTitles()).toHaveLength(6)
  })

  it('keeps repository, filters and other parameters together', async () => {
    const { list, getAddress, getTitles } = await openApp('/acme/beta?utm=mail')

    await list.update({ types: ['bug fix'] })
    await list.update({ sort: 'number-asc', searchQuery: 'roof' })
    expect(getAddress()).toBe('/acme/beta?utm=mail&type=bug+fix&q=roof&sort=number-asc')
    expect(getTitles()).toEqual(['Roof of acme/beta'])
    expect(list.activeFilterCount.value).toBe(2)

    // The same link in another browser
    expect((await openApp(getAddress())).getTitles()).toEqual(['Roof of acme/beta'])

    await list.selectRepository(alpha)
    expect(getTitles()).toEqual(['Roof of acme/alpha'])
    await list.clearFilters()
    expect(getAddress()).toBe('/acme/alpha?utm=mail&sort=number-asc')
  })

  it('goes back to the previous repository, not through every filter', async () => {
    const { list, getAddress, getTitles, go } = await openApp('/acme/alpha')
    await list.update({ types: ['feature'] })
    await list.update({ types: ['feature'], priorities: ['medium'] })
    await list.selectRepository(beta)
    await list.clearFilters()

    await go(-1)
    expect(getAddress()).toBe('/acme/alpha?type=feature&priority=medium')
    expect(getTitles()).toEqual(['Shed of acme/alpha'])

    await go(1)
    expect(getTitles()).toHaveLength(2)
  })

  it('remembers the repository that was selected, not the one of a link', async () => {
    const { list } = await openApp('/acme/alpha')
    expect((await openApp('/')).getAddress()).toBe('/?repo=all')

    await list.selectRepository(beta)
    expect((await openApp('/')).getAddress()).toBe('/acme/beta')
    expect((await openApp('/?q=shed')).getAddress()).toBe('/?repo=all&q=shed')
    expect((await openApp('/acme/alpha')).getAddress()).toBe('/acme/alpha')

    await list.selectRepository(null)
    expect((await openApp('/')).getAddress()).toBe('/?repo=all')

    storage.local['impl-viewer-last-repo'] = 'acme/deleted'
    expect((await openApp('/')).getAddress()).toBe('/?repo=all')
  })

  it('works if the browser denies access to its storage', async () => {
    vi.stubGlobal('window', {
      scrollTo: () => undefined,
      get localStorage(): Storage {
        throw new Error('denied')
      },
      get sessionStorage(): Storage {
        throw new Error('denied')
      },
    })
    const { list, getAddress } = await openApp('/')

    await list.selectRepository(beta)
    expect(getAddress()).toBe('/acme/beta')
  })

  describe('on the page of a plan', () => {
    const LIST = '/?repo=all&type=feature&q=shed&sort=number-asc'

    it('leads back to the list, also after a reload', async () => {
      const { router, getBackAddress } = await openApp(LIST)
      await router.push('/acme/beta/001')
      expect(getBackAddress()).toBe(LIST)

      expect((await openApp('/acme/beta/001')).getBackAddress()).toBe(LIST)
    })

    it('leads to the repository of the plan if the list does not contain it', async () => {
      expect((await openApp('/acme/beta/001')).getBackAddress()).toBe('/acme/beta')

      const { router, getBackAddress, list } = await openApp('/acme/alpha?type=feature')
      await router.push('/acme/beta/001')
      expect(getBackAddress()).toBe('/acme/beta')
      expect(list.repository.value?.fullName).toBe('acme/beta')

      storage.session['impl-viewer-last-list'] = '/acme/alpha?type=feature'
      expect((await openApp('/acme/beta/001')).getBackAddress()).toBe('/acme/beta')
    })

    it.each(['/acme/deleted', '/acme/alpha/001', '/404', ''])(
      'ignores the stored address "%s"',
      async (address) => {
        storage.session['impl-viewer-last-list'] = address

        expect((await openApp('/acme/beta/001')).getBackAddress()).toBe('/acme/beta')
      }
    )

    it('opens the list of a repository that is selected there', async () => {
      const { list, getAddress } = await openApp('/acme/beta/001')

      await list.selectRepository(alpha)
      expect(getAddress()).toBe('/acme/alpha')
    })
  })

  describe('search field', () => {
    beforeEach(() => {
      vi.useFakeTimers()
    })

    it('shows the query of a link', async () => {
      expect((await openApp('/?q=shed')).search.draft.value).toBe('shed')
    })

    it('searches while typing next to a list and keeps spaces', async () => {
      const { search, getAddress } = await openApp('/acme/beta?type=feature')

      search.setDraft('shed ')
      await vi.advanceTimersByTimeAsync(300)
      expect(getAddress()).toBe('/acme/beta?type=feature&q=shed')
      expect(search.draft.value).toBe('shed ')

      search.setDraft('shed of')
      await vi.advanceTimersByTimeAsync(300)
      expect(getAddress()).toBe('/acme/beta?type=feature&q=shed+of')

      search.clear()
      await vi.advanceTimersByTimeAsync(0)
      expect(getAddress()).toBe('/acme/beta?type=feature')
    })

    it('does not lose a filter that is set while typing', async () => {
      const { search, list, getAddress } = await openApp('/acme/beta')

      search.setDraft('shed')
      await list.update({ types: ['feature'] })
      await vi.advanceTimersByTimeAsync(300)
      expect(getAddress()).toBe('/acme/beta?type=feature&q=shed')
    })

    it('drops a text that is still waiting when the filters are cleared', async () => {
      const { search, list, getAddress } = await openApp('/acme/beta?type=feature')

      search.setDraft('shed')
      await vi.advanceTimersByTimeAsync(100)
      await list.clearFilters()
      await vi.advanceTimersByTimeAsync(1000)
      expect(getAddress()).toBe('/acme/beta')
      expect(search.draft.value).toBe('')

      search.setDraft('roof')
      await vi.advanceTimersByTimeAsync(300)
      expect(getAddress()).toBe('/acme/beta?q=roof')
    })

    it('waits for Enter on the page of a plan', async () => {
      const { search, getAddress } = await openApp('/acme/beta/001')

      search.setDraft('roof')
      await vi.advanceTimersByTimeAsync(1000)
      expect(getAddress()).toBe('/acme/beta/001')

      search.flush()
      await vi.advanceTimersByTimeAsync(0)
      expect(getAddress()).toBe('/acme/beta?q=roof')
    })

    it('survives a click on a section link of a plan, like the rest of the address', async () => {
      const { router, search, getAddress } = await openApp('/acme/beta/001?utm=mail')

      search.setDraft('roof')
      await vi.advanceTimersByTimeAsync(1000)
      // The same location as the links in PlanDetailView
      await router.push({ hash: '#plan-testing', query: router.currentRoute.value.query })
      await nextTick()
      expect(getAddress()).toBe('/acme/beta/001?utm=mail#plan-testing')
      expect(search.draft.value).toBe('roof')

      search.flush()
      await vi.advanceTimersByTimeAsync(0)
      expect(getAddress()).toBe('/acme/beta?q=roof')
    })

    it('drops a text that was not applied when the page changes', async () => {
      const { router, search, getBackAddress } = await openApp('/acme/beta?q=shed')
      await router.push('/acme/beta/001')
      await nextTick()
      expect(search.draft.value).toBe('shed')

      search.setDraft('roof')
      await router.push(getBackAddress())
      await nextTick()
      expect(search.draft.value).toBe('shed')
    })
  })
})
