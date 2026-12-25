import type { DataIssue, ManifestFile, RepoPlansManifest, Repository } from '../types'
import { upgradeRepoPlansManifest } from '../utils/legacyManifest'
import {
  formatIssue,
  isValid,
  timestamp,
  type Check,
  type ValidationIssue,
} from '../utils/validators/checks'
import {
  checkRepoPlansManifest,
  checkRepositoriesManifest,
  findDuplicateIds,
} from '../utils/validators/manifest'
import { checkPlan } from '../utils/validators/plan'
import { checkRepository } from '../utils/validators/repository'

export interface ManifestData {
  /** `null` if there is no usable list of repositories. */
  repositories: Repository[] | null
  plansManifests: RepoPlansManifest[]
  issues: DataIssue[]
}

const REPOSITORIES_FILE = 'repositories.json'

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

const toName = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() ? value : null

/** Leaves out single entries, so that one of them does not take all others with it. */
const keepValidEntries = <T extends { id: string | number }>(
  field: string,
  entries: unknown[],
  check: Check<T>,
  report: (issues: ValidationIssue[], entry: unknown) => void
): T[] => {
  const isUsable = entries.map((entry, index) => {
    const issues = check(entry, `${field}[${index}]`)
    report(issues, entry)
    return issues.length === 0
  })
  // Placeholders keep the positions that the messages name.
  const duplicates = findDuplicateIds(
    field,
    entries.map((entry, index) => (isUsable[index] ? (entry as T) : { id: `invalid ${index}` }))
  )
  report(duplicates, null)

  return entries.filter(
    (_entry, index) =>
      isUsable[index] && !duplicates.some(({ path }) => path === `${field}[${index}].id`)
  ) as T[]
}

const getCountIssues = (field: string, count: unknown, entries: unknown[]): ValidationIssue[] =>
  count === entries.length
    ? []
    : [{ path: field, message: `is ${String(count)}, but there are ${entries.length}` }]

/**
 * Reads the files of the pipeline. Whatever is invalid is left out and named with its file and
 * field, everything else is shown.
 */
export const readManifests = (files: ManifestFile[]): ManifestData => {
  const issues: DataIssue[] = []
  const plansManifests = new Map<string, RepoPlansManifest>()
  let repositories: Repository[] | null = null

  const createReport =
    (file: string, repository: string | null) =>
    (found: ValidationIssue[]): void => {
      issues.push(
        ...found.map((issue) => ({ repository, message: `${file}: ${formatIssue(issue)}` }))
      )
    }

  const readRepositories = (file: string, manifest: Record<string, unknown>): void => {
    const entries = manifest.repositories as unknown[]
    const report = createReport(file, null)
    const valid = keepValidEntries('repositories', entries, checkRepository, (found, entry) =>
      createReport(file, isObject(entry) ? toName(entry.fullName) : null)(found)
    )
    report(getCountIssues('totalRepositories', manifest.totalRepositories, entries))
    report(
      checkRepositoriesManifest({
        ...manifest,
        repositories: valid,
        totalRepositories: valid.length,
      })
    )
    repositories = valid
  }

  const readPlans = (file: string, manifest: Record<string, unknown>): void => {
    const repository = toName(manifest.repository)
    const report = createReport(file, repository)
    const entries = manifest.plans as unknown[]
    const plans = keepValidEntries('plans', entries, checkPlan, report)
    const found = checkRepoPlansManifest({ ...manifest, plans, totalPlans: plans.length })
    report(getCountIssues('totalPlans', manifest.totalPlans, entries))
    report(found)

    if (repository) {
      const { generatedAt, loadStatus, validation } = manifest as Partial<RepoPlansManifest>
      const isUsable = (field: string): boolean => !found.some(({ path }) => path.startsWith(field))
      plansManifests.set(repository, {
        repository,
        generatedAt: isValid(timestamp, generatedAt) ? generatedAt : '',
        ...(loadStatus && isUsable('loadStatus') ? { loadStatus } : {}),
        ...(validation && isUsable('validation') ? { validation } : {}),
        totalPlans: plans.length,
        plans,
      })
    }
  }

  for (const { file, content } of files) {
    const manifest = upgradeRepoPlansManifest(content)
    const report = createReport(file, isObject(manifest) ? toName(manifest.repository) : null)

    if (isObject(manifest) && Array.isArray(manifest.repositories)) {
      if (repositories) {
        report([{ path: '', message: 'is ignored, because another file lists the repositories' }])
      } else {
        readRepositories(file, manifest)
      }
    } else if (isObject(manifest) && Array.isArray(manifest.plans)) {
      if (plansManifests.has(String(manifest.repository))) {
        report([{ path: '', message: 'is ignored, because another file has these plans' }])
      } else {
        readPlans(file, manifest)
      }
    } else {
      report([{ path: '', message: 'has neither a list of repositories nor of plans' }])
    }
  }

  if (!files.some(({ file }) => file === REPOSITORIES_FILE)) {
    createReport(REPOSITORIES_FILE, null)([{ path: '', message: 'is missing' }])
  }

  return { repositories, plansManifests: [...plansManifests.values()], issues }
}
