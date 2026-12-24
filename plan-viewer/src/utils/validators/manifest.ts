import type { RepoPlansManifest, RepositoriesManifest } from '../../types'
import {
  assertValid,
  isValid,
  listOf,
  nonEmptyText,
  nonNegativeInteger,
  objectOf,
  oneOf,
  optional,
  text,
  timestamp,
  withRules,
  type ValidationIssue,
} from './checks.ts'
import { checkPlan } from './plan.ts'
import { checkRepository } from './repository.ts'

/** Raise the first number if older manifests no longer match the types. */
export const MANIFEST_VERSION = '2.0.0'

const findDuplicateIds = (field: string, entries: { id: string | number }[]): ValidationIssue[] => {
  const seenIds = new Set<string | number>()
  return entries.flatMap(({ id }, index) => {
    const isDuplicate = seenIds.has(id)
    seenIds.add(id)
    return isDuplicate ? [{ path: `${field}[${index}].id`, message: `is used twice: ${id}` }] : []
  })
}

const checkCount = (field: string, count: number, entries: unknown[]): ValidationIssue[] =>
  count === entries.length
    ? []
    : [{ path: field, message: `is ${count}, but there are ${entries.length}` }]

export const checkRepositoriesManifest = withRules(
  objectOf<RepositoriesManifest>({
    version: nonEmptyText,
    generatedAt: timestamp,
    totalRepositories: nonNegativeInteger,
    repositories: listOf(checkRepository),
  }),
  ({ repositories, totalRepositories }) => [
    ...checkCount('totalRepositories', totalRepositories, repositories),
    ...findDuplicateIds('repositories', repositories),
  ]
)

export const checkRepoPlansManifest = withRules(
  objectOf<RepoPlansManifest>({
    repository: nonEmptyText,
    generatedAt: timestamp,
    loadStatus: optional(oneOf(['failed'])),
    validation: optional(objectOf({ errors: listOf(text), warnings: listOf(text) })),
    totalPlans: nonNegativeInteger,
    plans: listOf(checkPlan),
  }),
  ({ plans, totalPlans }) => [
    ...checkCount('totalPlans', totalPlans, plans),
    ...findDuplicateIds('plans', plans),
  ]
)

export const isValidRepositoriesManifest = (value: unknown): value is RepositoriesManifest =>
  isValid(checkRepositoriesManifest, value)

export const isValidRepoPlansManifest = (value: unknown): value is RepoPlansManifest =>
  isValid(checkRepoPlansManifest, value)

export function assertValidRepositoriesManifest(
  value: unknown
): asserts value is RepositoriesManifest {
  assertValid(checkRepositoriesManifest, value, 'repositories manifest')
}

export function assertValidRepoPlansManifest(value: unknown): asserts value is RepoPlansManifest {
  assertValid(checkRepoPlansManifest, value, 'repository plans manifest')
}
