import { reactive } from 'vue'
import { describe, expect, it } from 'vitest'

import { PLAN_SORTS, PlanType, Priority, type PlanMetadata } from '../../../src/types'
import type { PlanListOptions, PlanSort } from '../../../src/types'
import { parseListQuery } from '../../../src/utils/listQuery'
import { parsePlan } from '../../../src/utils/parsers/planParser'
import { selectPlans } from '../../../src/utils/planSelection'
import { createPlan } from '../../support/createPlan'

const select = (plans: PlanMetadata[], options: Partial<PlanListOptions>): string[] =>
  selectPlans(plans, { ...parseListQuery({}), sort: 'number-asc', ...options }).map(
    ({ title }) => title
  )

describe('search', () => {
  const plans = [
    createPlan({
      number: 7,
      title: 'Auth API Error Consistency',
      type: PlanType.BUG_FIX,
      scope: 'Server `routes.ts`, Client UI (dialogs, toasts)',
      proposedChanges: [
        {
          heading: 'Shared codes',
          what: 'Map failures',
          why: 'Clarity',
          how: 'Use an enum',
          details: 'Table of variants',
        },
      ],
      implementationSteps: [
        { number: 1, name: 'Groundwork', steps: [{ text: 'List callers', completed: null }] },
      ],
      testingStrategy: 'Contract suite',
      rollout: 'Behind a flag',
      successCriteria: [{ text: 'Uniform payloads', completed: false }],
    }),
    createPlan({ number: 70, title: 'Garden shed', testingStrategy: 'Takes 7 days' }),
    createPlan({ number: 0, title: 'Roof' }),
  ]
  const search = (searchQuery: string) => select(plans, { searchQuery })

  it.each([
    'Auth API Error',
    'error auth',
    'bug  fix',
    'server routes.ts',
    'toasts',
    'shared codes',
    'enum',
    'variants',
    'groundwork callers',
    'contract',
    'flag',
    'uniform',
    '#7',
    '#007',
  ])('finds a plan by "%s"', (query) => {
    expect(search(query)).toEqual(['Auth API Error Consistency'])
  })

  it('finds a plain number as plan number and in texts', () => {
    expect(search('7')).toEqual(['Auth API Error Consistency', 'Garden shed'])
    expect(search('70')).toEqual(['Garden shed'])
    expect(search('#0')).toEqual(['Auth API Error Consistency', 'Garden shed'])
  })

  it('does not take a missing number for the number 0', () => {
    expect(search('0')).toEqual([])
    expect(search('#000')).toEqual([])
  })

  it('needs every word', () => {
    expect(search('auth garden')).toEqual([])
    expect(search(' ')).toHaveLength(3)
  })

  it('finds free text exactly if the plan publishes it', () => {
    const file = {
      repository: 'acme/app',
      path: 'implementation-plans/001_shed.md',
      name: '001_shed.md',
      content: `# Implementation Plan: Shed

## Problem / Objective
Keep the lawnmower dry.

## Current State
It rusts outside.

## Implementation Steps
1. **Phase 1: Build**
   - [ ] Pour the foundation

## Notes
Ask the neighbour.
`,
    }
    const published = [parsePlan(file, { publishFreeText: true })]
    const withheld = [parsePlan(file, { publishFreeText: false })]

    for (const searchQuery of ['lawnmower', 'rusts', 'neighbour']) {
      expect(select(published, { searchQuery })).toHaveLength(1)
      expect(select(withheld, { searchQuery })).toHaveLength(0)
    }
    expect(select(withheld, { searchQuery: 'shed foundation' })).toHaveLength(1)
  })
})

describe('filters', () => {
  const plans = [
    createPlan({ number: 1, title: 'A', scope: 'Stores', priority: Priority.HIGH }),
    createPlan({
      number: 2,
      title: 'B',
      scope: '`ui`, parsers',
      type: PlanType.BUG_FIX,
      completionPercentage: 50,
    }),
    createPlan({
      number: 3,
      title: 'C',
      scope: 'parsers',
      type: PlanType.REFACTOR,
      completionPercentage: 100,
    }),
  ]

  it('combines different filters and accepts any value of the same filter', () => {
    expect(select(plans, { types: ['bug fix', 'refactor'] })).toEqual(['B', 'C'])
    expect(select(plans, { types: ['bug fix', 'refactor'], scopes: ['ui'] })).toEqual(['B'])
    expect(select(plans, { priorities: ['high'], scopes: ['stor'] })).toEqual(['A'])
    expect(select(plans, { priorities: ['high'], searchQuery: 'parsers' })).toEqual([])
  })

  it.each(['`ui`, parsers', 'ui', '`UI`'])('accepts the scope "%s" from a link', (scope) => {
    expect(select(plans, { scopes: [scope] })).toEqual(['B'])
  })

  it('shows plans with unknown progress only while the range is not limited', () => {
    expect(select(plans, {})).toEqual(['A', 'B', 'C'])
    expect(select(plans, { completionMin: 50 })).toEqual(['B', 'C'])
    expect(select(plans, { completionMax: 50 })).toEqual(['B'])
  })
})

describe('sorting', () => {
  const known = [
    createPlan({
      number: 2,
      title: 'low',
      priority: Priority.LOW,
      completionPercentage: 0,
      updatedAt: '2026-01-01T00:00:00Z',
    }),
    createPlan({
      number: 10,
      title: 'critical',
      priority: Priority.CRITICAL,
      completionPercentage: 100,
      updatedAt: '2026-03-01T00:00:00Z',
    }),
    createPlan({
      number: 9,
      title: 'high',
      priority: Priority.HIGH,
      completionPercentage: 50,
      updatedAt: '2026-02-01T00:00:00Z',
    }),
  ]
  const unknown = createPlan({
    number: 0,
    title: 'unknown',
    priority: 'someday' as Priority,
    completionPercentage: null,
    updatedAt: 'someday',
  })

  it.each<[PlanSort, string[]]>([
    ['updated-desc', ['critical', 'high', 'low']],
    ['updated-asc', ['low', 'high', 'critical']],
    ['number-asc', ['low', 'high', 'critical']],
    ['number-desc', ['critical', 'high', 'low']],
    ['priority-desc', ['critical', 'high', 'low']],
    ['priority-asc', ['low', 'high', 'critical']],
    ['progress-desc', ['critical', 'high', 'low']],
    ['progress-asc', ['low', 'high', 'critical']],
  ])('orders by %s with unknown values at the end', (sort, expected) => {
    expect(select([unknown, ...known], { sort })).toEqual([...expected, 'unknown'])
  })

  it('has a stable order for equal values, whatever the order of the manifest', () => {
    const plans = [
      createPlan({ repository: 'acme/beta', number: 1, title: 'beta 1' }),
      createPlan({ repository: 'acme/alpha', number: 0, title: 'alpha b' }),
      createPlan({ repository: 'acme/alpha', number: 0, title: 'alpha a' }),
      createPlan({ repository: 'acme/alpha', number: 3, title: 'alpha 3' }),
      createPlan({ repository: 'acme/alpha', number: 2, title: 'alpha z' }),
    ]
    const expected = ['alpha z', 'alpha 3', 'alpha a', 'alpha b', 'beta 1']

    expect(select(plans, { sort: 'priority-desc' })).toEqual(expected)
    expect(select([...plans].reverse(), { sort: 'priority-asc' })).toEqual(expected)
  })

  it('does not change the given plans', () => {
    const plans = Object.freeze([...known]) as PlanMetadata[]

    for (const sort of PLAN_SORTS) {
      expect(select(plans, { sort })).toHaveLength(3)
    }
  })

  it('returns the plans of the store, so links can be looked up', () => {
    const plans = reactive([...known])

    expect(selectPlans(plans, parseListQuery({ q: 'critical' }))[0]).toBe(plans[1])
  })
})

describe('unknown type and priority', () => {
  const plans = [
    createPlan({ number: 1, title: 'Unlabelled', type: 'unknown', priority: 'unknown' }),
    createPlan({ number: 2, title: 'Low', priority: Priority.LOW }),
    createPlan({ number: 3, title: 'High', priority: Priority.HIGH }),
  ]

  it('can be filtered by an address like any other value', () => {
    const { types, priorities } = parseListQuery({ type: 'unknown', priority: 'unknown' })

    expect(select(plans, { types })).toEqual(['Unlabelled'])
    expect(select(plans, { priorities })).toEqual(['Unlabelled'])
    expect(select(plans, { types: [PlanType.FEATURE] })).toEqual(['Low', 'High'])
  })

  it('come last in both directions of the priority', () => {
    expect(select(plans, { sort: 'priority-desc' })).toEqual(['High', 'Low', 'Unlabelled'])
    expect(select(plans, { sort: 'priority-asc' })).toEqual(['Low', 'High', 'Unlabelled'])
  })
})
