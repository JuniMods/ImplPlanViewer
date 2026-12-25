import { NavigationFailureType, isNavigationFailure, type Router } from 'vue-router'

import { useAppStatusStore } from '../stores'

/** Most pages are there sooner. A placeholder for a moment would only flicker. */
const DELAY = 200

/** Tells the app when the next page takes a while, and clears an error once a page is there. */
export const trackLoading = (router: Router): void => {
  let timer: ReturnType<typeof setTimeout> | undefined

  router.beforeEach(() => {
    clearTimeout(timer)
    timer = setTimeout(() => {
      useAppStatusStore().isLoading = true
    }, DELAY)
  })

  router.onError(() => clearTimeout(timer))

  router.afterEach((_to, _from, failure) => {
    clearTimeout(timer)
    const status = useAppStatusStore()
    status.isLoading = false

    // A link to the page below the error counts as duplicated.
    if (!failure || isNavigationFailure(failure, NavigationFailureType.duplicated)) {
      status.error = null
    }
  })
}
