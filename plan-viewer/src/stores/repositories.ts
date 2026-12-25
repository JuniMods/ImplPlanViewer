import { defineStore } from 'pinia'

import type { Repository } from '../types'
import { findRepository } from '../utils'

interface RepositoriesState {
  all: Repository[]
}

export const useRepositoriesStore = defineStore('repositories', {
  state: (): RepositoriesState => ({ all: [] }),

  getters: {
    /** Shared lookup for routes, selectors and views: ID, full name or unique short name. */
    resolve:
      (state) =>
      (value: string): Repository | null =>
        findRepository(state.all, value),

    sortedByPlanCount: (state): Repository[] =>
      [...state.all].sort(
        (left, right) => right.planCount - left.planCount || left.name.localeCompare(right.name)
      ),
  },
})
