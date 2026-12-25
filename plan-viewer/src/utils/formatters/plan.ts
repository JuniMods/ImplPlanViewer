import type { PlanMetadata, Repository } from '../../types'
import { isHttpUrl } from './urls'

/** The number 0 stands for a file name without a number. */
export const formatPlanNumber = ({ number }: PlanMetadata): string =>
  number > 0 ? `#${String(number).padStart(3, '0')}` : '#---'

export const getPlanSourceUrl = (
  { path, sourceUrl }: PlanMetadata,
  { htmlUrl, defaultBranch }: Repository
): string =>
  isHttpUrl(sourceUrl)
    ? sourceUrl
    : `${htmlUrl}/blob/${defaultBranch}/${path.split('/').map(encodeURIComponent).join('/')}`
