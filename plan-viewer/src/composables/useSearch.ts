import { useDraft, type UseDraftResult } from './useDraft'
import { usePlanList } from './usePlanList'

export interface UseSearchResult extends UseDraftResult<string> {
  clear: () => void
}

/** Text of the search field. Next to a list it searches while typing, elsewhere on Enter. */
export const useSearch = (): UseSearchResult => {
  const { options, clearCount, isShown, update } = usePlanList()

  const search = useDraft({
    source: () => options.value.searchQuery,
    apply: (searchQuery) => void update({ searchQuery }),
    isApplied: (draft, searchQuery) => draft.trim() === searchQuery,
    isLive: isShown,
    resetOn: () => clearCount.value,
  })

  const clear = (): void => {
    search.setDraft('')
    if (isShown.value) {
      search.flush()
    }
  }

  return { ...search, clear }
}
