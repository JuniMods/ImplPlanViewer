import type { ManifestFile } from '../types'
import { usePlansStore, useRepositoriesStore } from '../stores'
import { MissingDataError } from './missingDataError'
import { readManifests } from './readManifests'

export const fillStores = (files: ManifestFile[]): void => {
  const { repositories, plansManifests, issues } = readManifests(files)

  if (issues.length > 0) {
    console.warn('Some plan data is invalid', issues)
  }
  if (!repositories) {
    throw new MissingDataError(issues.map(({ message }) => message))
  }

  const manifests = new Map(plansManifests.map((manifest) => [manifest.repository, manifest]))
  useRepositoriesStore().all = repositories.map((repository) => {
    const manifest = manifests.get(repository.fullName)
    // Without its plans, a repository must not look like an empty one.
    const isFailed = !manifest || (manifest.loadStatus ?? repository.loadStatus) === 'failed'
    return {
      ...repository,
      planCount: manifest?.plans.length ?? 0,
      ...(isFailed ? { loadStatus: 'failed' as const } : {}),
    }
  })
  usePlansStore().load(plansManifests, issues)
}

/** Loads the plans in a file of their own, so that the page can already show something. */
export const loadData = async (): Promise<void> => {
  const { manifestFiles } = await import('./bundledManifests')
  fillStores(manifestFiles)
}
