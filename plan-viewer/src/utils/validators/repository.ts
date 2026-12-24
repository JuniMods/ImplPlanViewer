import type { Repository } from '../../types'
import {
  flag,
  httpUrl,
  listOf,
  nonEmptyText,
  nonNegativeInteger,
  nullable,
  objectOf,
  oneOf,
  optional,
  positiveInteger,
  text,
} from './checks.ts'

export const checkRepository = objectOf<Repository>({
  id: positiveInteger,
  name: nonEmptyText,
  fullName: nonEmptyText,
  description: nullable(text),
  htmlUrl: httpUrl,
  defaultBranch: nonEmptyText,
  private: flag,
  archived: flag,
  disabled: flag,
  topics: listOf(text),
  planCount: nonNegativeInteger,
  loadStatus: optional(oneOf(['failed'])),
  updatedAt: nonEmptyText,
})
