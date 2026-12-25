import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'

import { MissingDataError } from '../../../src/bootstrap/missingDataError'
import { handleNavigationErrors } from '../../../src/router/navigationErrors'
import { useAppStatusStore } from '../../../src/stores'

const page = { template: '<div />' }
const LOAD_ERROR = { kind: 'load', target: '/ImplPlanViewer/plan' }
const chunkError = new Error('Failed to fetch dynamically imported module')

let isChunkMissing = true
let reportsPreloadError = true
let storage: Map<string, string>
let assign: ReturnType<typeof vi.fn>
let reload: ReturnType<typeof vi.fn>

const createTestRouter = (): Router => {
  const router = createRouter({
    history: createMemoryHistory('/ImplPlanViewer/'),
    routes: [
      { path: '/', component: page },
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
            // Vite reports a failed import with this event before it rejects.
            const event = Object.assign(new Event('vite:preloadError'), { payload: chunkError })
            window.dispatchEvent(event)
          }
          return Promise.reject(chunkError)
        },
      },
    ],
  })
  handleNavigationErrors(router)
  return router
}

const open = async (router: Router, path: string): Promise<void> => {
  await router.push(path).catch(() => undefined)
  await new Promise((resolve) => setTimeout(resolve))
}

describe('handleNavigationErrors', () => {
  beforeEach(() => {
    isChunkMissing = true
    reportsPreloadError = true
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
      details: [chunkError.message],
    })
    expect(console.error).toHaveBeenCalledWith(expect.any(String), chunkError)
  })
})
