import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { trackLoading } from '../../../src/router/loadingIndicator'
import { useAppStatusStore } from '../../../src/stores'

const page = { template: '<div />' }

const createTestRouter = async (duration: number) => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: page },
      {
        path: '/slow',
        component: () => new Promise((resolve) => setTimeout(() => resolve(page), duration)),
      },
      { path: '/broken', component: () => Promise.reject(new Error('broken')) },
    ],
  })
  trackLoading(router)
  router.onError(() => undefined)
  await router.push('/')
  return router
}

describe('trackLoading', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    setActivePinia(createPinia())
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('starts with a placeholder and removes it with the first page', async () => {
    expect(useAppStatusStore().isLoading).toBe(true)
    await createTestRouter(0)
    expect(useAppStatusStore().isLoading).toBe(false)
  })

  it.each([
    [150, false],
    [1000, true],
  ])('after %i ms of loading, a placeholder was shown: %s', async (duration, expected) => {
    const router = await createTestRouter(duration)
    const status = useAppStatusStore()

    const navigation = router.push('/slow')
    await vi.advanceTimersByTimeAsync(duration - 1)
    expect(status.isLoading).toBe(expected)

    await vi.advanceTimersByTimeAsync(1)
    await navigation
    expect(status.isLoading).toBe(false)
  })

  it('leaves the error of a page until the next one is there', async () => {
    const router = await createTestRouter(100)
    const status = useAppStatusStore()
    await router.push('/broken').catch(() => status.fail({ kind: 'load' }))

    const navigation = router.push('/slow')
    await vi.advanceTimersByTimeAsync(50)
    expect(status.error).not.toBeNull()

    await vi.advanceTimersByTimeAsync(50)
    await navigation
    expect(status.error).toBeNull()
  })

  it('removes the error for a link to the page below it', async () => {
    const router = await createTestRouter(0)
    const status = useAppStatusStore()
    status.fail({ kind: 'unexpected' })

    await router.push('/')

    expect(status.error).toBeNull()
  })
})
