import { toRaw } from 'vue'

import type { PlanListOptions, PlanMetadata, PlanSort } from '../types'
import { formatPlanNumber } from './formatters/plan'
import { getSearchTerms } from './formatters/text'
import { toPlainText } from './parsers/markdownText'
import { splitScope } from './parsers/scopeAreas'

interface PlanTexts {
  scope: string
  search: string
}

// Building the texts is the slow part of a search, and plans do not change after loading.
const textsByPlan = new WeakMap<PlanMetadata, PlanTexts>()

const createTexts = (plan: PlanMetadata): PlanTexts => {
  // Both spellings, so links with a whole scope and links with one of its parts match.
  const scope = [toPlainText(plan.scope), ...splitScope(plan.scope)].join('\n')
  const search = [
    plan.title,
    plan.type,
    plan.priority,
    scope,
    // Empty if the pipeline withheld the free text.
    plan.objective,
    plan.currentState,
    plan.notes,
    ...plan.proposedChanges.flatMap(({ heading, what, why, how, details = '' }) => [
      heading,
      what,
      why,
      how,
      details,
    ]),
    ...plan.implementationSteps.flatMap(({ name, steps }) => [
      name,
      ...steps.map(({ text }) => text),
    ]),
    plan.testingStrategy,
    plan.rollout,
    ...plan.successCriteria.map(({ text }) => text),
  ].join('\n')

  return { scope: scope.toLowerCase(), search: search.toLowerCase() }
}

const getTexts = (plan: PlanMetadata): PlanTexts => {
  const rawPlan = toRaw(plan)
  const texts = textsByPlan.get(rawPlan) ?? createTexts(rawPlan)
  textsByPlan.set(rawPlan, texts)
  return texts
}

/** `#7`, `#007` and the start of it only mean the number, `7` and `007` can also be in a text. */
const matchesTerm = (plan: PlanMetadata, text: string, term: string): boolean => {
  if (/^#\d+$/u.test(term)) {
    return (
      plan.number > 0 && (`#${plan.number}` === term || formatPlanNumber(plan).startsWith(term))
    )
  }

  return (
    text.includes(term) || (/^\d+$/u.test(term) && Number(term) === plan.number && plan.number > 0)
  )
}

const createFilter = (options: PlanListOptions): ((plan: PlanMetadata) => boolean) => {
  const { types, priorities, completionMin, completionMax } = options
  const scopes = options.scopes.map((scope) => toPlainText(scope).toLowerCase())
  const terms = getSearchTerms(options.searchQuery)
  const isRangeLimited = completionMin > 0 || completionMax < 100

  return (plan) => {
    const { completionPercentage: completion } = plan

    return (
      (types.length === 0 || types.includes(plan.type)) &&
      (priorities.length === 0 || priorities.includes(plan.priority)) &&
      // Unknown progress only matches as long as the range is not limited.
      (completion === null
        ? !isRangeLimited
        : completion >= completionMin && completion <= completionMax) &&
      (scopes.length === 0 || scopes.some((scope) => getTexts(plan).scope.includes(scope))) &&
      terms.every((term) => matchesTerm(plan, getTexts(plan).search, term))
    )
  }
}

const PRIORITY_RANKS: Record<string, number> = { critical: 4, high: 3, medium: 2, low: 1 }

type SortField = PlanSort extends `${infer Field}-${'asc' | 'desc'}` ? Field : never

/** `null` stands for an unknown value. */
const SORT_VALUES: Record<SortField, (plan: PlanMetadata) => number | null> = {
  updated: ({ updatedAt = '' }) => {
    const time = Date.parse(updatedAt)
    return Number.isNaN(time) ? null : time
  },
  number: ({ number }) => (number > 0 ? number : null),
  priority: ({ priority }) => PRIORITY_RANKS[priority] ?? null,
  progress: ({ completionPercentage }) => completionPercentage,
}

/** Unknown values come last in both directions. */
const compareValues = (left: number | null, right: number | null, direction: 1 | -1): number => {
  if (left === null || right === null) {
    return Number(left === null) - Number(right === null)
  }

  return (left - right) * direction
}

const compareNames = (left: PlanMetadata, right: PlanMetadata): number =>
  left.repository.localeCompare(right.repository) ||
  compareValues(SORT_VALUES.number(left), SORT_VALUES.number(right), 1) ||
  left.title.localeCompare(right.title)

const sortPlans = (plans: PlanMetadata[], sort: PlanSort): PlanMetadata[] => {
  const [field, direction] = sort.split('-') as [SortField, 'asc' | 'desc']

  return plans
    .map((plan) => ({ plan, value: SORT_VALUES[field](plan) }))
    .sort(
      (left, right) =>
        compareValues(left.value, right.value, direction === 'asc' ? 1 : -1) ||
        compareNames(left.plan, right.plan)
    )
    .map(({ plan }) => plan)
}

/** The only place that decides which plans a list shows, and in which order. */
export const selectPlans = (
  plans: readonly PlanMetadata[],
  options: PlanListOptions
): PlanMetadata[] => sortPlans(plans.filter(createFilter(options)), options.sort)
