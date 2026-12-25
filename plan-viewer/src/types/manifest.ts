import type { PlanMetadata } from './plan'
import type { Repository } from './repository'

/** The pipeline could not load the plans of this repository. */
export type LoadStatus = 'failed'

export interface RepositoriesManifest {
  version: string
  generatedAt: string
  totalRepositories: number
  repositories: Repository[]
}

export interface RepoPlansManifest {
  repository: string
  generatedAt: string
  loadStatus?: LoadStatus
  /** Errors stand for plans that are missing here, warnings for plans with gaps. */
  validation?: {
    errors: string[]
    warnings: string[]
  }
  totalPlans: number
  plans: PlanMetadata[]
}
