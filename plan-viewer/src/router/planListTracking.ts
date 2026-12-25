import { watch } from 'vue'
import { START_LOCATION, type RouteLocation, type Router } from 'vue-router'

import { usePlanListStore } from '../stores'
import { readStorage, writeStorage } from '../utils'
import { resolveTarget, type RouteTarget } from './routeTarget'

const STORAGE_KEY = 'impl-viewer-last-list'

const readLastList = (router: Router): RouteTarget | null => {
  const address = readStorage('sessionStorage', STORAGE_KEY)
  const target = address ? resolveTarget(router.resolve(address)) : null
  return target?.plan ? null : target
}

const updatePlanList = (router: Router, route: RouteLocation, isFirstPage: boolean): void => {
  const list = usePlanListStore()
  const target = resolveTarget(route)
  const shownList = target?.plan ? null : target
  const nextList = shownList ?? (isFirstPage ? readLastList(router) : null)

  if (nextList) {
    list.show(nextList.repository, router.resolve(nextList.location).query)
  }

  if (target?.plan) {
    const isListKnown = nextList !== null || !isFirstPage
    const isPlanInList = !list.repository || list.repository.id === target.repository.id
    if (!isListKnown || !isPlanInList) {
      list.show(target.repository, {})
    }
  }

  writeStorage('sessionStorage', STORAGE_KEY, router.resolve(list.location).fullPath)
}

/**
 * Copies the address of a plan list into the store. Other pages leave the list alone, so the way
 * back from a plan leads to it. The session storage keeps it for a reload on such a page.
 */
export const trackPlanList = (router: Router): void => {
  watch(
    router.currentRoute,
    (route, previous) => updatePlanList(router, route, previous === START_LOCATION),
    // `afterEach` runs after the first rendering, which would show the plans of the previous list.
    { flush: 'sync' }
  )
}
