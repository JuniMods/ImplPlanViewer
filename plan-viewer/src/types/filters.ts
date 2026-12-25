import type { PlanType, Priority } from './plan'

/** Field and direction. The first entry is the default. */
export const PLAN_SORTS = [
  'updated-desc',
  'updated-asc',
  'number-asc',
  'number-desc',
  'priority-desc',
  'priority-asc',
  'progress-desc',
  'progress-asc',
] as const

export type PlanSort = (typeof PLAN_SORTS)[number]

export interface PlanFilterValues {
  types: PlanType[]
  priorities: Priority[]
  scopes: string[]
  completionMin: number
  completionMax: number
  searchQuery: string
}

/** Everything the query of a plan list can say. */
export interface PlanListOptions extends PlanFilterValues {
  sort: PlanSort
}
