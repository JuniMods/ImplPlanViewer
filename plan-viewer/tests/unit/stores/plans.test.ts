import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

import { usePlansStore } from '../../../src/stores/plans'
import type { RepoPlansManifest } from '../../../src/types'
import { createPlan } from '../../support/createPlan'

const createManifest = (
  repository: string,
  numbers: number[],
  overrides: Partial<RepoPlansManifest> = {}
): RepoPlansManifest => ({
  repository,
  generatedAt: `2026-01-0${numbers.length}T00:00:00.000Z`,
  totalPlans: numbers.length,
  plans: numbers.map((number) => createPlan({ number, repository })),
  ...overrides,
})

describe('plans store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('keeps plans, time and messages per repository', () => {
    const store = usePlansStore()
    const validation = { errors: [], warnings: ['No plan files found'] }
    const alpha = createManifest('acme/alpha', [1, 2])
    const beta = createManifest('acme/beta', [1], { validation })
    const issues = [{ repository: null, message: 'other.json: is unknown' }]

    store.load([alpha, beta], issues)

    expect(store.plansByRepository('acme/alpha')).toEqual(alpha.plans)
    expect(store.plansByRepository('acme/missing')).toEqual([])
    expect(store.resolve('acme/beta', '001')).toEqual(beta.plans[0])
    expect(store.generatedAtByRepository).toEqual({
      'acme/alpha': alpha.generatedAt,
      'acme/beta': beta.generatedAt,
    })
    expect(store.validationByRepository).toEqual({ 'acme/beta': validation })
    expect(store.issues).toEqual(issues)
  })

  it('replaces everything that was loaded before', () => {
    const store = usePlansStore()
    store.load([createManifest('acme/alpha', [1])], [{ repository: null, message: 'old' }])

    store.load([createManifest('acme/beta', [1])])

    expect(Object.keys(store.byRepository)).toEqual(['acme/beta'])
    expect(store.issues).toEqual([])
  })
})
