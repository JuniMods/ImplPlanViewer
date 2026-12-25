import { createMemoryHistory } from 'vue-router'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createAppRouter } from '../../../src/router'
import { showNavigationTarget } from '../../../src/router/navigationTarget'
import { usePlansStore, useRepositoriesStore } from '../../../src/stores'
import { PlanType, Priority, type PlanMetadata, type Repository } from '../../../src/types'

type RouterTestPlan = PlanMetadata & {
  id?: string
  repository?: string
  planId?: string
  number?: number
  title?: string
}

type WindowLike = {
  scrollTo?: (x: number, y: number) => void
}

type DocumentLike = {
  title: string
}

const globalScope = globalThis as typeof globalThis & {
  window?: WindowLike
  document?: DocumentLike
}

const repositories: Repository[] = [
  {
    id: 1,
    name: 'Alpha',
    fullName: 'JuniMods/Alpha',
    description: 'Alpha repository',
    htmlUrl: 'https://github.com/JuniMods/Alpha',
    defaultBranch: 'main',
    private: false,
    archived: false,
    disabled: false,
    topics: ['viewer'],
    planCount: 1,
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
]
const alpha = repositories[0] as Repository

const openPath = async (path: string) => {
  const router = createAppRouter({ history: createMemoryHistory('/ImplPlanViewer/') })
  await router.push(path)
  await router.isReady()
  return router
}

const plansByRepository: Record<string, RouterTestPlan[]> = {
  'JuniMods/Alpha': [
    {
      type: PlanType.FEATURE,
      priority: Priority.HIGH,
      scope: 'frontend',
      id: 'JuniMods/Alpha-042_router',
      repository: 'JuniMods/Alpha',
      number: 42,
      title: 'Router plan',
    },
  ],
}

describe('router configuration', () => {
  const originalWindow = globalScope.window
  const originalDocument = globalScope.document

  beforeEach(() => {
    setActivePinia(createPinia())

    const repositoriesStore = useRepositoriesStore()
    repositoriesStore.$patch({
      all: repositories,
    })

    const plansStore = usePlansStore()
    plansStore.$patch({
      byRepository: plansByRepository,
    })

    globalScope.document = { title: '' }
    globalScope.window = { scrollTo: vi.fn() }
  })

  afterEach(() => {
    if (originalWindow === undefined) {
      delete globalScope.window
    } else {
      globalScope.window = originalWindow
    }

    if (originalDocument === undefined) {
      delete globalScope.document
    } else {
      globalScope.document = originalDocument
    }
  })

  it('sets route title on successful repository navigation', async () => {
    const router = createAppRouter({ history: createMemoryHistory() })

    await router.push('/1')
    await router.isReady()

    expect(router.currentRoute.value.name).toBe('repository')
    expect(globalScope.document?.title).toBe('JuniMods/Alpha – Implementation Plan Viewer')
  })

  it('waits for the data before it decides which addresses exist', async () => {
    useRepositoriesStore().all = []
    const router = createAppRouter({
      history: createMemoryHistory(),
      loadData: async () => {
        await Promise.resolve()
        useRepositoriesStore().all = repositories
      },
    })

    await router.push('/JuniMods/Alpha/042')

    expect(router.currentRoute.value.name).toBe('plan-detail')
  })

  it('leaves the address of a plan alone if its repository could not be loaded', async () => {
    useRepositoriesStore().all = [{ ...alpha, loadStatus: 'failed' }]
    usePlansStore().byRepository = {}

    expect((await openPath('/JuniMods/Alpha/042?q=a')).currentRoute.value.fullPath).toBe(
      '/JuniMods/Alpha/042?q=a'
    )
    expect((await openPath('/JuniMods/Missing/042')).currentRoute.value.path).toBe('/404')
  })

  it('redirects unknown repositories to not-found', async () => {
    const router = createAppRouter({ history: createMemoryHistory() })

    await router.push('/999')
    await router.isReady()

    expect(router.currentRoute.value.name).toBe('not-found')
    expect(router.currentRoute.value.path).toBe('/404')
    expect(globalScope.document?.title).toBe('Not Found')
  })

  it('redirects unknown plans to not-found', async () => {
    const router = createAppRouter({ history: createMemoryHistory() })

    await router.push('/1/999')
    await router.isReady()

    expect(router.currentRoute.value.name).toBe('not-found')
    expect(router.currentRoute.value.path).toBe('/404')
  })

  it('supports known plan routes', async () => {
    const router = createAppRouter({ history: createMemoryHistory() })

    await router.push('/1/42')
    await router.isReady()

    expect(router.currentRoute.value.name).toBe('plan-detail')
    expect(globalScope.document?.title).toBe('Router plan – JuniMods/Alpha')
  })

  it.each([
    ['/JuniMods/Alpha', '/JuniMods/Alpha'],
    ['/junimods/ALPHA', '/JuniMods/Alpha'],
    ['/alpha', '/JuniMods/Alpha'],
    ['/JuniMods%2FAlpha', '/JuniMods/Alpha'],
    ['/JuniMods/Alpha/42', '/JuniMods/Alpha/042'],
    ['/JuniMods/Alpha/042_router', '/JuniMods/Alpha/042'],
    ['/1/42', '/JuniMods/Alpha/042'],
    ['/1/JuniMods%2FAlpha-042_router', '/JuniMods/Alpha/042'],
    ['/JuniMods%2FAlpha/42', '/JuniMods/Alpha/042'],
    ['/alpha?type=feature#plans', '/JuniMods/Alpha?type=feature#plans'],
  ])('leads %s to the canonical address %s', async (path, expected) => {
    const router = await openPath(path)

    expect(router.currentRoute.value.fullPath).toBe(expected)
  })

  it('rejects an ambiguous short repository name instead of picking one', async () => {
    useRepositoriesStore().$patch({
      all: [alpha, { ...alpha, id: 2, fullName: 'Other/Alpha' }],
    })

    expect((await openPath('/alpha')).currentRoute.value.name).toBe('not-found')
    expect((await openPath('/other/alpha')).currentRoute.value.path).toBe('/Other/Alpha')
  })

  it('hands scrolling and focus over to showNavigationTarget', () => {
    expect(createAppRouter({ history: createMemoryHistory() }).options.scrollBehavior).toBe(
      showNavigationTarget
    )
  })

  it('keeps the title of the shown page when a navigation fails', async () => {
    const router = await openPath('/JuniMods/Alpha')
    router.beforeResolve(() => false)

    await router.push('/JuniMods/Alpha/42')

    expect(router.currentRoute.value.name).toBe('repository')
    expect(globalScope.document?.title).toBe('JuniMods/Alpha – Implementation Plan Viewer')
  })
})
