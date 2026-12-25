import {
  onScopeDispose,
  shallowRef,
  toValue,
  watch,
  type MaybeRefOrGetter,
  type ShallowRef,
} from 'vue'

export interface UseDraftOptions<T> {
  /** The applied value. */
  source: () => T
  apply: (value: T) => void
  /** Whether the draft matches the applied value, although it may be written differently. */
  isApplied: (draft: T, value: T) => boolean
  /** Without it only `flush` applies the draft. */
  isLive?: MaybeRefOrGetter<boolean>
  /** Drops the draft whenever this value changes, even if the applied value stays the same. */
  resetOn?: () => unknown
  delay?: number
}

export interface UseDraftResult<T> {
  draft: Readonly<ShallowRef<T>>
  setDraft: (value: T) => void
  /** Applies the draft without waiting. */
  flush: () => void
}

/**
 * Value of a field that is applied after a short pause. The field keeps what was entered, for
 * example a space at the end. It only changes if the applied value becomes a different one.
 */
export const useDraft = <T>({
  source,
  apply,
  isApplied,
  isLive = true,
  resetOn = () => undefined,
  delay = 300,
}: UseDraftOptions<T>): UseDraftResult<T> => {
  const draft = shallowRef(source()) as ShallowRef<T>
  let timer: ReturnType<typeof setTimeout> | undefined

  const reset = (): void => {
    clearTimeout(timer)
    if (!isApplied(draft.value, source())) {
      draft.value = source()
    }
  }

  const flush = (): void => {
    clearTimeout(timer)
    apply(draft.value)
  }

  const setDraft = (value: T): void => {
    clearTimeout(timer)
    draft.value = value
    if (toValue(isLive) && !isApplied(value, source())) {
      timer = setTimeout(flush, delay)
    }
  }

  watch(source, (value, previous) => {
    // A getter that creates an object returns a new one for the same value.
    if (!isApplied(previous, value)) {
      reset()
    }
  })
  watch([() => toValue(isLive), resetOn], reset)
  onScopeDispose(() => clearTimeout(timer))

  return { draft, setDraft, flush }
}
