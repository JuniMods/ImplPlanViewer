import type { Router } from 'vue-router'

import { MissingDataError } from '../bootstrap/missingDataError'
import { useAppStatusStore } from '../stores'
import { loadPage } from '../utils/loadPage'
import { trackLatestNavigation } from './latestNavigation'

const RELOAD_TARGET_KEY = 'impl-viewer-reload-target'

/** Remembers the reload target. Without working storage a reload could loop, so it reports `false`. */
const rememberReload = (target: string): boolean => {
  try {
    if (window.sessionStorage.getItem(RELOAD_TARGET_KEY) === target) {
      return false
    }

    window.sessionStorage.setItem(RELOAD_TARGET_KEY, target)
    return window.sessionStorage.getItem(RELOAD_TARGET_KEY) === target
  } catch {
    return false
  }
}

const forgetReload = (): void => {
  try {
    window.sessionStorage.removeItem(RELOAD_TARGET_KEY)
  } catch {
    // Without storage there is nothing to forget.
  }
}

/**
 * Shows errors instead of the page and leaves the address alone, so trying again leads to the page.
 *
 * A new deployment replaces the hashed files, so an open tab can no longer load them. In that case
 * the target page is loaded once from the server, and the error appears if that does not help.
 * Offline it appears at once, because the browser would replace the app with its own error page.
 *
 * If the user has moved on by then, the error only goes to the console.
 */
export const handleNavigationErrors = (router: Router): void => {
  const chunkErrors = new WeakSet<Error>()
  const isLatest = trackLatestNavigation(router)

  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('vite:preloadError', (event) => {
      chunkErrors.add(event.payload)
    })
  }

  router.onError((error, to) => {
    if (!isLatest(to)) {
      console.warn('A navigation failed after a newer one had replaced it', error)
      return
    }

    const status = useAppStatusStore()

    if (chunkErrors.has(error)) {
      const target = router.resolve(to.fullPath).href

      if (navigator.onLine && rememberReload(target)) {
        loadPage(target)
      } else {
        status.fail({ kind: 'load', target })
      }
    } else if (error instanceof MissingDataError) {
      status.fail({ kind: 'data', details: error.details })
    } else {
      status.failUnexpectedly(error, router.resolve(to.fullPath).href)
    }
  })

  router.afterEach((_to, _from, failure) => {
    if (!failure) {
      forgetReload()
    }
  })
}
