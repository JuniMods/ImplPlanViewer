import { describe, expect, it } from 'vitest'

import { PlanType, Priority, type PlanMetadata, type Repository } from '../../../src/types'
import { findPlan, findRepository, getPlanLocation } from '../../../src/utils'

const createPlan = (name: string, number: number): PlanMetadata & { id: string } =>
  ({
    id: `acme/app-${name}`,
    repository: 'acme/app',
    number,
    type: PlanType.FEATURE,
    priority: Priority.LOW,
    scope: 'frontend',
  }) as PlanMetadata & { id: string }

const createRepository = (id: number, fullName: string): Repository =>
  ({ id, fullName, name: fullName.split('/')[1] }) as Repository

const app = createRepository(1, 'acme/app')

const getSegments = (plans: PlanMetadata[]) =>
  plans.map((plan) => {
    const params = getPlanLocation(app, plans, plan)?.params as { planId: string } | undefined
    return params?.planId
  })

describe('findRepository', () => {
  const repositories = [app, createRepository(2, 'acme/Second'), createRepository(3, 'other/app')]

  it('finds repositories by ID, full name and unique short name in any case', () => {
    expect(findRepository(repositories, '2')?.id).toBe(2)
    expect(findRepository(repositories, 'OTHER/App')?.id).toBe(3)
    expect(findRepository(repositories, 'second')?.id).toBe(2)
  })

  it('returns nothing for ambiguous, unknown and empty names', () => {
    expect(findRepository(repositories, 'app')).toBeNull()
    expect(findRepository(repositories, 'missing')).toBeNull()
    expect(findRepository(repositories, ' ')).toBeNull()
  })
})

describe('plan links', () => {
  it('uses padded numbers when they are unique', () => {
    expect(getSegments([createPlan('001_a', 1), createPlan('37-b', 37)])).toEqual(['001', '037'])
  })

  it('falls back to the short ID when numbers are missing or duplicated', () => {
    const plans = [
      createPlan('1-a', 0),
      createPlan('2-b', 0),
      createPlan('003_c', 3),
      createPlan('003_d', 3),
    ]

    expect(getSegments(plans)).toEqual(['1-a', '2-b', '003_c', '003_d'])
    expect(findPlan(plans, '0')).toBeNull()
    expect(findPlan(plans, '3')).toBeNull()
  })

  it('never links two plans to the same address', () => {
    // The short ID "37" of the first plan equals the number of the second one.
    const plans = [createPlan('37', 0), createPlan('037_b', 37)]
    const segments = getSegments(plans)

    expect(segments).toEqual(['acme/app-37', '037'])
    expect(segments.map((segment) => findPlan(plans, segment ?? ''))).toEqual(plans)
  })

  it('finds a plan by number, short ID and full ID', () => {
    const plans = [createPlan('037_a', 37), createPlan('38-b', 0)]

    for (const value of ['37', '037', '037_a', 'acme/app-037_a']) {
      expect(findPlan(plans, value)).toBe(plans[0])
    }
    expect(findPlan(plans, '38-b')).toBe(plans[1])
  })

  it('ignores the case of a file name unless that makes it ambiguous', () => {
    const plans = [createPlan('Setup', 0), createPlan('Notes', 0), createPlan('NOTES', 0)]

    expect(findPlan(plans, 'SETUP')).toBe(plans[0])
    expect(findPlan(plans, 'NOTES')).toBe(plans[2])
    expect(findPlan(plans, 'notes')).toBeNull()
    expect(getSegments(plans)).toEqual(['Setup', 'Notes', 'NOTES'])
  })

  it('offers no link for a plan without number and ID', () => {
    const plan = { type: PlanType.CHORE, priority: Priority.LOW, scope: '' }

    expect(getPlanLocation(app, [plan], plan)).toBeNull()
  })
})
