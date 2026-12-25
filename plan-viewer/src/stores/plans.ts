import { defineStore } from 'pinia'

import type { PlanMetadata, RepoPlansManifest } from '../types'
import { assertValidRepoPlansManifest, findPlan } from '../utils'

interface PlansState {
  byRepository: Record<string, PlanMetadata[]>
  /** Time at which the pipeline wrote the plans of a repository. */
  generatedAtByRepository: Record<string, string>
  currentRepository: string | null
  loading: boolean
  error: string | null
}

const getErrorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : 'Failed to load plans'

export const usePlansStore = defineStore('plans', {
  state: (): PlansState => ({
    byRepository: {},
    generatedAtByRepository: {},
    currentRepository: null,
    loading: false,
    error: null,
  }),

  getters: {
    repositories: (state): string[] => Object.keys(state.byRepository).sort(),

    currentPlans: (state): PlanMetadata[] =>
      state.currentRepository ? (state.byRepository[state.currentRepository] ?? []) : [],

    totalPlans: (state): number =>
      Object.values(state.byRepository).reduce((total, plans) => total + plans.length, 0),

    plansByRepository:
      (state) =>
      (repository: string): PlanMetadata[] =>
        state.byRepository[repository] ?? [],

    /** Shared lookup for routes and views: number, short ID or full ID. */
    resolve:
      (state) =>
      (repository: string, value: string): PlanMetadata | null =>
        findPlan(state.byRepository[repository] ?? [], value),
  },

  actions: {
    loadRepositoryPlans(manifest: RepoPlansManifest): void {
      this.loading = true
      this.error = null

      try {
        assertValidRepoPlansManifest(manifest)

        this.byRepository = {
          ...this.byRepository,
          [manifest.repository]: [...manifest.plans],
        }
        this.generatedAtByRepository = {
          ...this.generatedAtByRepository,
          [manifest.repository]: manifest.generatedAt,
        }

        if (this.currentRepository === null) {
          this.currentRepository = manifest.repository
        }
      } catch (error) {
        this.error = getErrorMessage(error)
      } finally {
        this.loading = false
      }
    },

    loadRepositoryPlansBatch(manifests: RepoPlansManifest[]): void {
      this.loading = true
      this.error = null

      try {
        const nextByRepository: Record<string, PlanMetadata[]> = {}
        const nextGeneratedAt: Record<string, string> = {}

        for (const manifest of manifests) {
          assertValidRepoPlansManifest(manifest)
          nextByRepository[manifest.repository] = [...manifest.plans]
          nextGeneratedAt[manifest.repository] = manifest.generatedAt
        }

        this.byRepository = nextByRepository
        this.generatedAtByRepository = nextGeneratedAt

        if (this.currentRepository && nextByRepository[this.currentRepository]) {
          return
        }

        this.currentRepository = Object.keys(nextByRepository)[0] ?? null
      } catch (error) {
        this.byRepository = {}
        this.generatedAtByRepository = {}
        this.currentRepository = null
        this.error = getErrorMessage(error)
      } finally {
        this.loading = false
      }
    },

    selectRepository(repository: string): void {
      if (!this.byRepository[repository]) {
        this.currentRepository = null
        this.error = `Repository ${repository} has no loaded plans`
        return
      }

      this.currentRepository = repository
      this.error = null
    },

    clearSelection(): void {
      this.currentRepository = null
      this.error = null
    },
  },
})
