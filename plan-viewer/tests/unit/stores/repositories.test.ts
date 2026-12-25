import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

import { useRepositoriesStore } from '../../../src/stores/repositories'
import { createRepository } from '../../support/createRepository'

describe('repositories store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('sorts by the number of plans, then by name', () => {
    const store = useRepositoriesStore()
    store.all = [
      createRepository(1, 'acme/beta', { planCount: 1 }),
      createRepository(2, 'acme/alpha', { planCount: 5 }),
      createRepository(3, 'acme/gamma', { planCount: 5 }),
    ]

    expect(store.sortedByPlanCount.map(({ id }) => id)).toEqual([2, 3, 1])
    expect(store.all.map(({ id }) => id)).toEqual([1, 2, 3])
  })

  it('finds a repository by its name or ID', () => {
    const store = useRepositoriesStore()
    store.all = [createRepository(7, 'acme/beta')]

    expect(store.resolve('acme/beta')?.id).toBe(7)
    expect(store.resolve('7')?.id).toBe(7)
    expect(store.resolve('acme/missing')).toBeNull()
  })
})
