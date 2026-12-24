import type { Router } from 'vue-router'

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
 * A new deployment replaces the hashed view files, so an open tab can no longer load them.
 * Loads the target page once from the server. If that does not help, the error view is shown.
 */
export const recoverFromMissingChunks = (router: Router): void => {
  if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
    return
  }

  const chunkErrors = new WeakSet<Error>()

  window.addEventListener('vite:preloadError', (event) => {
    chunkErrors.add(event.payload)
  })

  router.onError((error, to) => {
    if (!chunkErrors.has(error)) {
      return
    }

    const target = router.resolve(to.fullPath).href

    if (rememberReload(target)) {
      const { pathname, search } = window.location
      const isCurrentPage = target.replace(/#.*$/u, '') === `${pathname}${search}`

      // Assigning the current address with a hash would only scroll.
      if (isCurrentPage) {
        window.location.reload()
      } else {
        window.location.assign(target)
      }
      return
    }

    void router.replace({
      name: 'error',
      query: { message: 'This page could not be loaded. Please try again later.' },
    })
  })

  router.afterEach((_to, _from, failure) => {
    if (!failure) {
      forgetReload()
    }
  })
}
