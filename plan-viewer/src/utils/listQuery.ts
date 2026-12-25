import type { LocationQuery, LocationQueryRaw } from 'vue-router'

import {
  PLAN_SORTS,
  isPlanType,
  isPriority,
  type PlanFilterValues,
  type PlanListOptions,
  type PlanSort,
} from '../types'

const LIST_PARAMS = ['type', 'priority', 'scope', 'completionMin', 'completionMax', 'q', 'sort']
const DEFAULT_SORT: PlanSort = PLAN_SORTS[0]

export const NO_FILTERS: Readonly<PlanFilterValues> = {
  types: [],
  priorities: [],
  scopes: [],
  completionMin: 0,
  completionMax: 100,
  searchQuery: '',
}

export const getQueryValues = (query: LocationQuery, name: string): string[] => {
  const values = [query[name] ?? []].flat()
  return [
    ...new Set(values.map((value) => value?.trim() ?? '').filter((value) => value.length > 0)),
  ]
}

const getCompletion = (query: LocationQuery, name: string, fallback: number): number => {
  const value = Number.parseInt(getQueryValues(query, name)[0] ?? '', 10)
  return Number.isNaN(value) ? fallback : Math.max(0, Math.min(100, value))
}

export const hasListParams = (query: LocationQuery): boolean =>
  LIST_PARAMS.some((name) => name in query)

/** Reads the query of a plan list. Values that do not exist are ignored. */
export const parseListQuery = (query: LocationQuery): PlanListOptions => {
  const min = getCompletion(query, 'completionMin', NO_FILTERS.completionMin)
  const max = getCompletion(query, 'completionMax', NO_FILTERS.completionMax)
  const [sort] = getQueryValues(query, 'sort')

  return {
    types: getQueryValues(query, 'type').filter(isPlanType),
    priorities: getQueryValues(query, 'priority').filter(isPriority),
    scopes: getQueryValues(query, 'scope'),
    completionMin: Math.min(min, max),
    completionMax: Math.max(min, max),
    searchQuery: getQueryValues(query, 'q')[0] ?? '',
    sort: PLAN_SORTS.find((value) => value === sort) ?? DEFAULT_SORT,
  }
}

/** Writes only what differs from the default. Parameters of others in `query` stay. */
export const toListQuery = (options: PlanListOptions, query: LocationQuery): LocationQueryRaw => {
  const searchQuery = options.searchQuery.trim()

  return {
    ...Object.fromEntries(Object.entries(query).filter(([name]) => !LIST_PARAMS.includes(name))),
    ...(options.types.length > 0 ? { type: options.types } : {}),
    ...(options.priorities.length > 0 ? { priority: options.priorities } : {}),
    ...(options.scopes.length > 0 ? { scope: options.scopes } : {}),
    ...(options.completionMin > NO_FILTERS.completionMin
      ? { completionMin: options.completionMin }
      : {}),
    ...(options.completionMax < NO_FILTERS.completionMax
      ? { completionMax: options.completionMax }
      : {}),
    ...(searchQuery ? { q: searchQuery } : {}),
    ...(options.sort === DEFAULT_SORT ? {} : { sort: options.sort }),
  }
}

export const countActiveFilters = (options: PlanListOptions): number =>
  options.types.length +
  options.priorities.length +
  options.scopes.length +
  (options.completionMin > NO_FILTERS.completionMin ? 1 : 0) +
  (options.completionMax < NO_FILTERS.completionMax ? 1 : 0) +
  (options.searchQuery ? 1 : 0)
