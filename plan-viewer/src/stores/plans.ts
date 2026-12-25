import { defineStore } from 'pinia'

import type { DataIssue, PlanMetadata, RepoPlansManifest } from '../types'
import { findPlan } from '../utils'

type Validation = NonNullable<RepoPlansManifest['validation']>

interface PlansState {
  byRepository: Record<string, PlanMetadata[]>
  /** Time at which the pipeline wrote the plans of a repository. */
  generatedAtByRepository: Record<string, string>
  /** What the pipeline reported. Repositories without messages are missing. */
  validationByRepository: Record<string, Validation>
  /** What the app itself had to leave out. */
  issues: DataIssue[]
}

export const usePlansStore = defineStore('plans', {
  state: (): PlansState => ({
    byRepository: {},
    generatedAtByRepository: {},
    validationByRepository: {},
    issues: [],
  }),

  getters: {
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
    load(manifests: RepoPlansManifest[], issues: DataIssue[] = []): void {
      this.byRepository = Object.fromEntries(
        manifests.map(({ repository, plans }) => [repository, plans])
      )
      this.generatedAtByRepository = Object.fromEntries(
        manifests.map(({ repository, generatedAt }) => [repository, generatedAt])
      )
      this.validationByRepository = Object.fromEntries(
        manifests.flatMap(({ repository, validation }) =>
          validation ? [[repository, validation]] : []
        )
      )
      this.issues = issues
    },
  },
})
