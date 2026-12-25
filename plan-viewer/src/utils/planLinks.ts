import { toRaw } from 'vue'
import type { LocationQueryRaw, RouteLocationNamedRaw } from 'vue-router'

import type { PlanMetadata, Repository } from '../types'

/** Returns the only match. An ambiguous key must not silently pick the first entry. */
const findUnique = <T>(entries: readonly T[], matches: (entry: T) => boolean): T | null => {
  const found = entries.filter(matches)
  return found.length === 1 ? (found[0] ?? null) : null
}

const toText = (value: unknown): string =>
  typeof value === 'string' || typeof value === 'number' ? String(value).trim() : ''

/** Full plan ID as written by the pipeline, e.g. `owner/repo-37-implementation-plan-name`. */
const getPlanId = (plan: PlanMetadata): string => toText(plan.id)

/** Plan ID without the repository prefix, e.g. `37-implementation-plan-name`. */
const getShortPlanId = (plan: PlanMetadata): string => {
  const id = getPlanId(plan)
  const prefix = `${toText(plan.repository)}-`
  return id.startsWith(prefix) ? id.slice(prefix.length) : id
}

/** The pipeline writes 0 if the file name has no number, so 0 means "no number". */
const getPlanNumber = (plan: PlanMetadata): number | null => {
  const text = toText(plan.number)
  return /^\d+$/u.test(text) && Number(text) > 0 ? Number(text) : null
}

/** Finds a repository by numeric ID, full name or unambiguous short name. */
export const findRepository = (
  repositories: readonly Repository[],
  value: string
): Repository | null => {
  const target = value.trim().toLowerCase()

  if (!target) {
    return null
  }

  return (
    repositories.find((repository) => repository.id.toString() === target) ??
    repositories.find((repository) => repository.fullName.toLowerCase() === target) ??
    findUnique(repositories, (repository) => repository.name.toLowerCase() === target)
  )
}

/** Finds a plan by full ID, unambiguous number (`37` or `037`) or short ID. */
export const findPlan = <T extends PlanMetadata>(plans: readonly T[], value: string): T | null => {
  const target = value.trim()

  if (!target) {
    return null
  }

  const byId = findUnique(plans, (plan) => getPlanId(plan) === target)
  if (byId) {
    return byId
  }

  const targetNumber = /^\d+$/u.test(target) ? Number(target) : null
  const byNumber =
    targetNumber === null ? null : findUnique(plans, (plan) => getPlanNumber(plan) === targetNumber)

  return (
    byNumber ??
    findUnique(plans, (plan) => getShortPlanId(plan) === target) ??
    findUnique(plans, (plan) => getShortPlanId(plan).toLowerCase() === target.toLowerCase())
  )
}

/**
 * Returns the URL segment of a plan: its number if possible, otherwise its short or full ID.
 * Only a segment that `findPlan` resolves back to the same plan is used.
 */
const getPlanSegment = (plans: readonly PlanMetadata[], plan: PlanMetadata): string | null => {
  const number = getPlanNumber(plan)
  const candidates = [
    number === null ? '' : String(number).padStart(3, '0'),
    getShortPlanId(plan),
    getPlanId(plan),
  ]

  return candidates.find((candidate) => toRaw(findPlan(plans, candidate)) === toRaw(plan)) ?? null
}

const getRepositoryParams = (repository: Repository): { owner: string; repo: string } => {
  const [owner = '', ...repo] = repository.fullName.split('/')
  return { owner, repo: repo.join('/') }
}

/** Value of `?repo=` for the list of all repositories. */
export const ALL_REPOSITORIES = 'all'

const LIST_ROUTES = new Set<unknown>(['home', 'repository'])

export const isListRoute = (routeName: unknown): boolean => LIST_ROUTES.has(routeName)

export const withoutRepository = (query: LocationQueryRaw): LocationQueryRaw =>
  Object.fromEntries(Object.entries(query).filter(([name]) => name !== 'repo'))

/**
 * Address of the plans of one repository, or of all repositories for `null`. The latter is named
 * in the query, because the plain start page opens the repository that was selected last.
 */
export const getListLocation = (
  repository: Repository | null,
  query: LocationQueryRaw = {}
): RouteLocationNamedRaw => {
  const otherParams = withoutRepository(query)

  return repository
    ? { name: 'repository', params: getRepositoryParams(repository), query: otherParams }
    : { name: 'home', query: { repo: ALL_REPOSITORIES, ...otherParams } }
}

/** Returns `null` if the plan has neither a usable number nor an ID to link to. */
export const getPlanLocation = (
  repository: Repository,
  plans: readonly PlanMetadata[],
  plan: PlanMetadata
): RouteLocationNamedRaw | null => {
  const planId = getPlanSegment(plans, plan)

  return planId === null
    ? null
    : { name: 'plan-detail', params: { ...getRepositoryParams(repository), planId } }
}
