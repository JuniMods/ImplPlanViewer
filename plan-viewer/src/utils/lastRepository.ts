import type { Repository } from '../types'
import { ALL_REPOSITORIES } from './planLinks'
import { readStorage, writeStorage } from './storage'

const STORAGE_KEY = 'impl-viewer-last-repo'

/** Keeps a choice of the user. Opening a link is none, so it does not change the start page. */
export const rememberRepository = (repository: Repository | null): void =>
  writeStorage('localStorage', STORAGE_KEY, repository?.fullName ?? ALL_REPOSITORIES)

/** Full name of the repository that was selected last, or `null`. */
export const getRememberedRepository = (): string | null => readStorage('localStorage', STORAGE_KEY)
