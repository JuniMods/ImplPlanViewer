import { describe, expect, it } from 'vitest'

import { PlanType, Priority } from '../../../src/types'
import { countActiveFilters, parseListQuery, toListQuery } from '../../../src/utils/listQuery'

const DEFAULTS = {
  types: [],
  priorities: [],
  scopes: [],
  completionMin: 0,
  completionMax: 100,
  searchQuery: '',
  sort: 'updated-desc',
}

describe('list query', () => {
  it('uses defaults for an empty query and writes none of them', () => {
    expect(parseListQuery({})).toEqual(DEFAULTS)
    expect(toListQuery(parseListQuery({}), {})).toEqual({})
    expect(countActiveFilters(parseListQuery({}))).toBe(0)
  })

  it('reads what it writes', () => {
    const options = parseListQuery({
      type: [PlanType.FEATURE, PlanType.BUG_FIX],
      priority: Priority.HIGH,
      scope: ['stores', 'Client UI (dialogs, toasts)'],
      completionMin: '30',
      completionMax: '80',
      q: ' auth  error ',
      sort: 'priority-asc',
    })

    expect(options).toEqual({
      types: [PlanType.FEATURE, PlanType.BUG_FIX],
      priorities: [Priority.HIGH],
      scopes: ['stores', 'Client UI (dialogs, toasts)'],
      completionMin: 30,
      completionMax: 80,
      searchQuery: 'auth  error',
      sort: 'priority-asc',
    })
    expect(toListQuery(options, {})).toEqual({
      type: [PlanType.FEATURE, PlanType.BUG_FIX],
      priority: [Priority.HIGH],
      scope: ['stores', 'Client UI (dialogs, toasts)'],
      completionMin: 30,
      completionMax: 80,
      q: 'auth  error',
      sort: 'priority-asc',
    })
    // The order is no filter.
    expect(countActiveFilters(options)).toBe(8)
  })

  it('ignores values that do not exist, are empty or repeat', () => {
    expect(
      parseListQuery({
        type: ['feature', 'invalid', 'feature', null],
        priority: '',
        scope: ['  api  ', '', 'api'],
        completionMin: 'abc',
        completionMax: '',
        q: null,
        sort: 'title-asc',
      })
    ).toEqual({ ...DEFAULTS, types: ['feature'], scopes: ['api'] })
  })

  it('keeps the completion range within 0 and 100 and in order', () => {
    expect(parseListQuery({ completionMin: '120', completionMax: '-5' })).toEqual(DEFAULTS)
    expect(parseListQuery({ completionMin: '90', completionMax: '10' })).toMatchObject({
      completionMin: 10,
      completionMax: 90,
    })
  })

  it('leaves parameters of others alone and replaces its own', () => {
    const query = { utm: 'mail', type: 'feature', sort: 'number-asc' }

    expect(toListQuery({ ...parseListQuery(query), types: [] }, query)).toEqual({
      utm: 'mail',
      sort: 'number-asc',
    })
  })
})
