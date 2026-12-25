import type { LoadStatus } from './manifest'

export interface Repository {
  id: number
  name: string
  fullName: string
  description: string | null
  htmlUrl: string
  defaultBranch: string
  private: boolean
  archived: boolean
  disabled: boolean
  topics: string[]
  planCount: number
  loadStatus?: LoadStatus
  updatedAt: string
}
