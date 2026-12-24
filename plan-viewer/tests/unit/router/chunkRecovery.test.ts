import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'

import { recoverFromMissingChunks } from '../../../src/router/chunkRecovery'

const page = { template: '<div />' }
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
      { path: '/error', name: 'error', component: page },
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
  recoverFromMissingChunks(router)
  return router
}

const open = async (router: Router, path: string): Promise<void> => {
  await router.push(path).catch(() => undefined)
  await new Promise((resolve) => setTimeout(resolve))
}

describe('recoverFromMissingChunks', () => {
  beforeEach(() => {
    isChunkMissing = true
    reportsPreloadError = true
    storage = new Map()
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

  it('shows the error view instead of reloading a second time', async () => {
    await open(createTestRouter(), '/plan')
    const reloadedRouter = createTestRouter()
    await open(reloadedRouter, '/plan')

    expect(assign).toHaveBeenCalledOnce()
    expect(reloadedRouter.currentRoute.value.name).toBe('error')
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
    expect(router.currentRoute.value.name).toBe('error')
  })

  it('does not reload when the storage silently drops the value', async () => {
    window.sessionStorage.setItem = () => undefined
    const router = createTestRouter()
    await open(router, '/plan')

    expect(assign).not.toHaveBeenCalled()
    expect(router.currentRoute.value.name).toBe('error')
  })

  it('leaves other navigation errors alone', async () => {
    reportsPreloadError = false
    const router = createTestRouter()
    await open(router, '/plan')

    expect(assign).not.toHaveBeenCalled()
    expect(router.currentRoute.value.fullPath).toBe('/')
  })
})
