import { effectScope, nextTick, ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useDraft } from '../../../src/composables'

const setup = () => {
  const applied = ref('')
  const isLive = ref(true)
  const scope = effectScope()
  const field = scope.run(() =>
    useDraft<string>({
      source: () => applied.value,
      apply: (value) => {
        applied.value = value.trim()
      },
      isApplied: (draft, value) => draft.trim() === value,
      isLive,
    })
  )

  if (!field) {
    throw new Error('The scope did not run.')
  }

  return { ...field, applied, isLive, stop: () => scope.stop() }
}

describe('useDraft', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('applies the draft after a pause and leaves the field as entered', async () => {
    const { draft, setDraft, applied } = setup()

    setDraft('b')
    vi.advanceTimersByTime(299)
    setDraft('bug ')
    vi.advanceTimersByTime(299)
    expect(applied.value).toBe('')

    vi.advanceTimersByTime(1)
    await nextTick()
    expect(applied.value).toBe('bug')
    expect(draft.value).toBe('bug ')

    setDraft('bug fix')
    vi.advanceTimersByTime(300)
    expect(applied.value).toBe('bug fix')
  })

  it('applies the draft at once with flush, and only once', async () => {
    const { setDraft, flush, applied } = setup()

    setDraft('bug')
    flush()
    expect(applied.value).toBe('bug')

    await nextTick()
    applied.value = 'other'
    vi.advanceTimersByTime(1000)
    expect(applied.value).toBe('other')
  })

  it('follows changes from outside and drops what was entered before', async () => {
    const { draft, setDraft, applied } = setup()

    setDraft('pending')
    applied.value = 'external'
    await nextTick()
    vi.advanceTimersByTime(1000)

    expect(draft.value).toBe('external')
    expect(applied.value).toBe('external')
  })

  it('waits for flush while it is not live, and starts over when that changes', async () => {
    const { draft, setDraft, flush, applied, isLive } = setup()

    setDraft('pending')
    isLive.value = false
    await nextTick()
    vi.advanceTimersByTime(1000)
    expect([draft.value, applied.value]).toEqual(['', ''])

    setDraft('later')
    vi.advanceTimersByTime(1000)
    expect(applied.value).toBe('')
    flush()
    expect(applied.value).toBe('later')
  })

  it('keeps the draft if the source only returns a new object', async () => {
    const range = ref({ min: 0 })
    const apply = vi.fn()
    const scope = effectScope()
    const field = scope.run(() =>
      useDraft<{ min: number }>({
        source: () => ({ ...range.value }),
        apply,
        isApplied: (left, right) => left.min === right.min,
      })
    )

    field?.setDraft({ min: 40 })
    range.value = { min: 0 }
    await nextTick()
    vi.advanceTimersByTime(300)

    expect(apply).toHaveBeenCalledExactlyOnceWith({ min: 40 })
    scope.stop()
  })

  it('applies nothing after its component is gone', () => {
    const { setDraft, applied, stop } = setup()

    setDraft('pending')
    stop()
    vi.advanceTimersByTime(1000)

    expect(applied.value).toBe('')
  })
})
