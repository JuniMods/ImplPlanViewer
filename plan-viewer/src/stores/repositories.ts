import { defineStore } from 'pinia'

import type { RepositoriesManifest, Repository } from '../types'
import { assertValidRepositoriesManifest, findRepository } from '../utils'

interface RepositoriesState {
  all: Repository[]
  loading: boolean
  error: string | null
}

const getErrorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : 'Failed to load repositories'

export const useRepositoriesStore = defineStore('repositories', {
  state: (): RepositoriesState => ({
    all: [],
    loading: false,
    error: null,
  }),

  getters: {
    repoById:
      (state) =>
      (id: Repository['id']): Repository | undefined =>
        state.all.find((repository) => repository.id === id),

    /** Shared lookup for routes, selectors and views: ID, full name or unique short name. */
    resolve:
      (state) =>
      (value: string): Repository | null =>
        findRepository(state.all, value),

    sortedByPlanCount: (state): Repository[] =>
      [...state.all].sort(
        (left, right) => right.planCount - left.planCount || left.name.localeCompare(right.name)
      ),

    privateRepos: (state): Repository[] => state.all.filter((repository) => repository.private),

    publicRepos: (state): Repository[] => state.all.filter((repository) => !repository.private),
  },

  actions: {
    loadRepositories(manifest: RepositoriesManifest): void {
      this.loading = true
      this.error = null

      try {
        assertValidRepositoriesManifest(manifest)

        this.all = [...manifest.repositories]
      } catch (error) {
        this.all = []
        this.error = getErrorMessage(error)
      } finally {
        this.loading = false
      }
    },
  },
})
