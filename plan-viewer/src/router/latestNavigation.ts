import {
  NavigationFailureType,
  isNavigationFailure,
  type RouteLocationNormalized,
  type Router,
} from 'vue-router'

/**
 * Tells whether a navigation is still the latest one. The router also reports the end of those that
 * a newer one has replaced. They must not change what the page shows.
 */
export const trackLatestNavigation = (
  router: Router
): ((to: RouteLocationNormalized) => boolean) => {
  let latest: RouteLocationNormalized | undefined

  router.beforeEach((to) => {
    latest = to
  })

  // A link to the current page also cancels a pending navigation, but skips the guards.
  router.afterEach((to, _from, failure) => {
    if (isNavigationFailure(failure, NavigationFailureType.duplicated)) {
      latest = to
    }
  })

  return (to) => to === latest
}
