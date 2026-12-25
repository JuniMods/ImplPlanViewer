import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'

import { MissingDataError } from '../../../src/bootstrap/missingDataError'
import { createAppRouter } from '../../../src/router'
import { handleNavigationErrors } from '../../../src/router/navigationErrors'
import { useAppStatusStore } from '../../../src/stores'

const page = { template: '<div />' }
const LOAD_ERROR = { kind: 'load', target: '/ImplPlanViewer/plan' }
const chunkError = new Error('Failed to fetch dynamically imported module')

let isChunkMissing = true
let reportsPreloadError = true
let latePage: Promise<typeof page>
let failLatePage: () => void
let storage: Map<string, string>
let assign: ReturnType<typeof vi.fn>
let reload: ReturnType<typeof vi.fn>

/** Vite reports a failed import with this event before it rejects. */
const reportChunkError = (): void => {
  window.dispatchEvent(Object.assign(new Event('vite:preloadError'), { payload: chunkError }))
}

const createTestRouter = (): Router => {
  const router = createRouter({
    history: createMemoryHistory('/ImplPlanViewer/'),
    routes: [
      { path: '/', component: page },
      { path: '/other', component: page },
      { path: '/late', component: () => latePage },
      {
        path: '/data',
        component: () => Promise.reject(new MissingDataError(['a.json: is empty'])),
      },
      {
        path: '/plan',
        component: () => {
          if (!isChunkMissing) {
            return Promise.resolve(page)
          }
          if (reportsPreloadError) {
            reportChunkError()
          }
          return Promise.reject(chunkError)
        },
      },
    ],
  })
  handleNavigationErrors(router)
  return router
}

const waitForTasks = () => new Promise((resolve) => setTimeout(resolve))

const open = async (router: Router, path: string): Promise<void> => {
  await router.push(path).catch(() => undefined)
  await waitForTasks()
}

describe('handleNavigationErrors', () => {
  beforeEach(() => {
    isChunkMissing = true
    reportsPreloadError = true
    latePage = new Promise((_resolve, reject) => {
      failLatePage = () => {
        reportChunkError()
        reject(chunkError)
      }
    })
    storage = new Map()
    setActivePinia(createPinia())
    vi.stubGlobal('navigator', { onLine: true })
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    assign = vi.fn()
    reload = vi.fn()

    vi.stubGlobal(
      'window',
      Object.assign(new EventTarget(), {
        location: { pathname: '/ImplPlanViewer/', search: '', assign, reload },
        sessionStorage: {
          getItem: (key: string) => storage.get(key) ?? null,
          setItem: (key: string, value: string) => storage.set(key, value),
          removeItem: (key: string) => storage.delete(key),
        },
      })
    )
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('loads the target page from the server', async () => {
    await open(createTestRouter(), '/plan#notes')

    expect(assign).toHaveBeenCalledExactlyOnceWith('/ImplPlanViewer/plan#notes')
  })

  it('reloads when the target is already the current address', async () => {
    window.location.pathname = '/ImplPlanViewer/plan'
    await open(createTestRouter(), '/plan#notes')

    expect(reload).toHaveBeenCalledOnce()
    expect(assign).not.toHaveBeenCalled()
  })

  it('keeps the placeholder until the server answers', async () => {
    await open(createTestRouter(), '/plan')

    expect(useAppStatusStore()).toMatchObject({ error: null, isLoading: true })
  })

  it('shows an error and leaves the address alone instead of reloading a second time', async () => {
    await open(createTestRouter(), '/plan')
    const reloadedRouter = createTestRouter()
    await open(reloadedRouter, '/plan')

    expect(assign).toHaveBeenCalledOnce()
    expect(reloadedRouter.currentRoute.value.fullPath).toBe('/')
    expect(useAppStatusStore()).toMatchObject({ error: LOAD_ERROR, isLoading: false })
  })

  it('reloads again for a later deployment once a navigation succeeded', async () => {
    const router = createTestRouter()
    await open(router, '/plan')
    await open(router, '/')
    await open(router, '/plan')

    expect(assign).toHaveBeenCalledTimes(2)
  })

  it('does not reload without storage, because that could loop', async () => {
    window.sessionStorage.setItem = () => {
      throw new Error('blocked')
    }
    const router = createTestRouter()
    await open(router, '/plan')

    expect(assign).not.toHaveBeenCalled()
    expect(useAppStatusStore().error).toEqual(LOAD_ERROR)
  })

  it('does not reload when the storage silently drops the value', async () => {
    window.sessionStorage.setItem = () => undefined
    const router = createTestRouter()
    await open(router, '/plan')

    expect(assign).not.toHaveBeenCalled()
    expect(useAppStatusStore().error).toEqual(LOAD_ERROR)
  })

  it('does not reload without a connection', async () => {
    vi.stubGlobal('navigator', { onLine: false })
    await open(createTestRouter(), '/plan')

    expect(assign).not.toHaveBeenCalled()
    expect(useAppStatusStore().error).toEqual(LOAD_ERROR)
  })

  it('explains missing data', async () => {
    await open(createTestRouter(), '/data')

    expect(useAppStatusStore().error).toEqual({ kind: 'data', details: ['a.json: is empty'] })
  })

  it('shows other errors without a reload and writes them to the console', async () => {
    reportsPreloadError = false
    await open(createTestRouter(), '/plan')

    expect(assign).not.toHaveBeenCalled()
    expect(useAppStatusStore().error).toEqual({
      kind: 'unexpected',
      target: '/ImplPlanViewer/plan',
    })
    expect(console.error).toHaveBeenCalledWith(expect.any(String), chunkError)
  })

  it.each([
    ['another page', '/other', true],
    ['another page, offline', '/other', false],
    ['the current page', '/', true],
  ])('ignores a late error after a link to %s', async (_name, nextPath, onLine) => {
    vi.stubGlobal('navigator', { onLine })
    const log = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const router = createTestRouter()
    await open(router, '/')

    const late = open(router, '/late')
    await waitForTasks()
    await open(router, nextPath)
    failLatePage()
    await late

    expect(router.currentRoute.value.path).toBe(nextPath)
    expect(useAppStatusStore().error).toBeNull()
    expect(assign).not.toHaveBeenCalled()
    expect(storage.size).toBe(0)
    expect(log).toHaveBeenCalledExactlyOnceWith(expect.any(String), chunkError)
  })

  it('still handles the error if the same page was requested twice', async () => {
    const router = createTestRouter()
    await open(router, '/')

    const first = open(router, '/late')
    await waitForTasks()
    const second = open(router, '/late')
    await waitForTasks()
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    failLatePage()
    await Promise.all([first, second])

    expect(assign).toHaveBeenCalledExactlyOnceWith('/ImplPlanViewer/late')
  })

  describe('when the data does not load at the start of the app', () => {
    const start = (loadData: () => Promise<void>): Promise<void> =>
      open(createAppRouter({ history: createMemoryHistory('/ImplPlanViewer/'), loadData }), '/')

    it('explains missing data instead of loading forever', async () => {
      await start(() => Promise.reject(new MissingDataError(['a.json: is empty'])))

      expect(useAppStatusStore()).toMatchObject({
        error: { kind: 'data', details: ['a.json: is empty'] },
        isLoading: false,
      })
    })

    it('reloads once if the file is missing, then shows an error', async () => {
      const failToLoad = (): Promise<void> => {
        reportChunkError()
        return Promise.reject(chunkError)
      }
      await start(failToLoad)

      expect(reload).toHaveBeenCalledOnce()
      expect(useAppStatusStore()).toMatchObject({ error: null, isLoading: true })

      await start(failToLoad)

      expect(reload).toHaveBeenCalledOnce()
      expect(useAppStatusStore()).toMatchObject({
        error: { kind: 'load', target: '/ImplPlanViewer/' },
        isLoading: false,
      })
    })
  })
})
