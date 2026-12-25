import { NavigationFailureType, isNavigationFailure, type Router } from 'vue-router'

import { useAppStatusStore } from '../stores'
import { trackLatestNavigation } from './latestNavigation'

/** Most pages are there sooner. A placeholder for a moment would only flicker. */
const DELAY = 200

/** Tells the app when the next page takes a while, and clears an error once a page is there. */
export const trackLoading = (router: Router): void => {
  const isLatest = trackLatestNavigation(router)
  let timer: ReturnType<typeof setTimeout> | undefined

  router.beforeEach(() => {
    clearTimeout(timer)
    timer = setTimeout(() => {
      useAppStatusStore().isLoading = true
    }, DELAY)
  })

  router.onError((_error, to) => {
    if (isLatest(to)) {
      clearTimeout(timer)
    }
  })

  router.afterEach((to, _from, failure) => {
    if (!isLatest(to)) {
      return
    }

    clearTimeout(timer)
    const status = useAppStatusStore()
    status.isLoading = false

    // A link to the page below the error counts as duplicated.
    if (!failure || isNavigationFailure(failure, NavigationFailureType.duplicated)) {
      status.error = null
    }
  })
}
