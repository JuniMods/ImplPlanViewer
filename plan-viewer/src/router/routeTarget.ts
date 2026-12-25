import type { LocationQuery, RouteLocation, RouteLocationNamedRaw } from 'vue-router'

import { usePlansStore, useRepositoriesStore } from '../stores'
import type { PlanMetadata, Repository } from '../types'
import {
  ALL_REPOSITORIES,
  getListLocation,
  getPlanLocation,
  getQueryValues,
  getRememberedRepository,
  hasListParams,
  withoutRepository,
} from '../utils'

/** What a route shows. Without a plan it is a list, without a repository the list of all plans. */
export type RouteTarget = { location: RouteLocationNamedRaw } & (
  { repository: Repository; plan: PlanMetadata } | { repository: Repository | null; plan: null }
)

const getParam = (route: RouteLocation, name: string): string => {
  const value = route.params[name]
  return typeof value === 'string' ? value : ''
}

/**
 * `?repo=` comes before the repository of the path. In old links it is the newer choice: the header
 * wrote it there when somebody changed the repository.
 */
const createListTarget = (
  pathRepository: Repository | null,
  query: LocationQuery
): RouteTarget | null => {
  const [requested] = getQueryValues(query, 'repo')
  const isAll = requested?.toLowerCase() === ALL_REPOSITORIES
  const repository =
    requested && !isAll ? useRepositoriesStore().resolve(requested) : isAll ? null : pathRepository

  return requested && !isAll && !repository
    ? null
    : { repository, plan: null, location: getListLocation(repository, query) }
}

/** The plain start page says nothing about the list, so the last choice of the user counts. */
const resolveStartPage = ({ query }: RouteLocation): RouteTarget | null =>
  createListTarget(
    hasListParams(query) ? null : useRepositoriesStore().resolve(getRememberedRepository() ?? ''),
    query
  )

const resolveRepositoryTarget = (value: string, { query }: RouteLocation): RouteTarget | null => {
  const repository = useRepositoriesStore().resolve(value)
  return repository ? createListTarget(repository, query) : null
}

const resolvePlanTarget = (
  repositoryValue: string,
  planId: string,
  { query }: RouteLocation
): RouteTarget | null => {
  const plansStore = usePlansStore()
  const repository = useRepositoriesStore().resolve(repositoryValue)
  const plan = repository ? plansStore.resolve(repository.fullName, planId) : null
  const location =
    repository && plan
      ? getPlanLocation(repository, plansStore.plansByRepository(repository.fullName), plan)
      : null

  return repository && plan && location
    ? { repository, plan, location: { ...location, query: withoutRepository(query) } }
    : null
}

/** Finds the repository and plan of a route, including links in the old format. */
export const resolveTarget = (route: RouteLocation): RouteTarget | null => {
  const owner = getParam(route, 'owner')
  const repo = getParam(route, 'repo')

  switch (route.name) {
    case 'home':
      return resolveStartPage(route)
    case 'legacy-repository':
      return resolveRepositoryTarget(getParam(route, 'repoId'), route)
    case 'repository':
      return (
        resolveRepositoryTarget(`${owner}/${repo}`, route) ?? resolvePlanTarget(owner, repo, route)
      )
    case 'plan-detail':
      return resolvePlanTarget(`${owner}/${repo}`, getParam(route, 'planId'), route)
    default:
      return null
  }
}
