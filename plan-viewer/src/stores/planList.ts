import { defineStore } from 'pinia'
import type { LocationQuery, RouteLocationNamedRaw } from 'vue-router'

import type { PlanListOptions, PlanMetadata, Repository } from '../types'
import { countActiveFilters, getListLocation, parseListQuery } from '../utils'
import { usePlansStore } from './plans'
import { useRepositoriesStore } from './repositories'

interface PlanListState {
  /** `null` stands for all repositories. */
  repository: Repository | null
  query: LocationQuery
  /** Changes when somebody clears the filters, so fields drop what they have not applied yet. */
  clearCount: number
}

/**
 * The plan list as its address describes it. On other pages it is the list that "Back" leads to.
 * Only the router calls `show`. Everything else changes the address, see `usePlanList`.
 */
export const usePlanListStore = defineStore('planList', {
  state: (): PlanListState => ({ repository: null, query: {}, clearCount: 0 }),

  getters: {
    options: (state): PlanListOptions => parseListQuery(state.query),

    location: (state): RouteLocationNamedRaw => getListLocation(state.repository, state.query),

    activeFilterCount(): number {
      return countActiveFilters(this.options)
    },

    /** Repositories whose plans the list contains. */
    repositories: (state): Repository[] =>
      state.repository ? [state.repository] : useRepositoriesStore().all,

    /** Plans before filtering. */
    plans(): PlanMetadata[] {
      const plansStore = usePlansStore()
      return this.repositories.flatMap(({ fullName }) => plansStore.plansByRepository(fullName))
    },
  },

  actions: {
    show(repository: Repository | null, query: LocationQuery): void {
      this.repository = repository
      this.query = query
    },
  },
})
