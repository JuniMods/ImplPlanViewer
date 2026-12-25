import { storeToRefs } from 'pinia'
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { usePlanListStore } from '../stores'
import type { PlanListOptions, Repository } from '../types'
import { NO_FILTERS, getListLocation, isListRoute, rememberRepository, toListQuery } from '../utils'

/**
 * Reads and changes the plan list. Changes only go to the address. The router writes the result
 * into the store, so links, reloads and "Back" take the same way as a click.
 */
export const usePlanList = () => {
  const route = useRoute()
  const router = useRouter()
  const list = usePlanListStore()
  const isShown = computed(() => isListRoute(route.name))

  const update = async (changes: Partial<PlanListOptions>): Promise<void> => {
    const query = toListQuery({ ...list.options, ...changes }, list.query)
    const location = getListLocation(list.repository, query)
    // One entry in the history per list, not one per filter.
    await (isShown.value ? router.replace(location) : router.push(location))
  }

  const clearFilters = async (): Promise<void> => {
    await update(NO_FILTERS)
    // Fields can hold an entry that is not in the address yet.
    list.clearCount += 1
  }

  const selectRepository = async (repository: Repository | null): Promise<void> => {
    rememberRepository(repository)
    await router.push(getListLocation(repository, list.query))
  }

  return {
    ...storeToRefs(list),
    /** `false` on pages without a list, e.g. the details of a plan. */
    isShown,
    update,
    clearFilters,
    selectRepository,
  }
}
