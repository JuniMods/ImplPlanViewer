import { beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, ref } from 'vue'

import { useKeyboard } from '../../../src/composables/useKeyboard'

type KeyboardHandler = (event: KeyboardEvent) => void

type KeyboardTargetMock = {
  addEventListener: (type: 'keydown', listener: KeyboardHandler) => void
  removeEventListener: (type: 'keydown', listener: KeyboardHandler) => void
  dispatch: (event: Partial<KeyboardEvent> & { key: string; target?: EventTarget | null }) => void
}

const createKeyboardTargetMock = (): KeyboardTargetMock => {
  const listeners = new Set<KeyboardHandler>()

  return {
    addEventListener: (_type, listener) => {
      listeners.add(listener)
    },
    removeEventListener: (_type, listener) => {
      listeners.delete(listener)
    },
    dispatch: (event) => {
      let isPrevented = false
      const keyboardEvent = {
        key: event.key,
        altKey: event.altKey ?? false,
        ctrlKey: event.ctrlKey ?? false,
        metaKey: event.metaKey ?? false,
        shiftKey: event.shiftKey ?? false,
        get defaultPrevented() {
          return isPrevented
        },
        target: event.target ?? null,
        preventDefault:
          event.preventDefault ??
          (() => {
            isPrevented = true
          }),
      } as unknown as KeyboardEvent

      listeners.forEach((listener) => listener(keyboardEvent))
    },
  }
}

describe('useKeyboard composable', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('triggers configured shortcuts for slash, arrows, and escape', () => {
    const keyboardTarget = createKeyboardTargetMock()
    const onFocusSearch = vi.fn()
    const onPreviousPlan = vi.fn()
    const onNextPlan = vi.fn()
    const onBackToIndex = vi.fn()

    const scope = effectScope()
    scope.run(() =>
      useKeyboard({
        keyboardTarget,
        onFocusSearch,
        onPreviousPlan,
        onNextPlan,
        onBackToIndex,
      })
    )

    keyboardTarget.dispatch({ key: '/' })
    keyboardTarget.dispatch({ key: 'ArrowLeft' })
    keyboardTarget.dispatch({ key: 'ArrowRight' })
    keyboardTarget.dispatch({ key: 'Escape' })

    expect(onFocusSearch).toHaveBeenCalledTimes(1)
    expect(onPreviousPlan).toHaveBeenCalledTimes(1)
    expect(onNextPlan).toHaveBeenCalledTimes(1)
    expect(onBackToIndex).toHaveBeenCalledTimes(1)

    scope.stop()
  })

  it('ignores shortcuts for editable targets, modifier keys, and disabled state', () => {
    const keyboardTarget = createKeyboardTargetMock()
    const onFocusSearch = vi.fn()
    const onPreviousPlan = vi.fn()
    const enabled = ref(true)

    const scope = effectScope()
    scope.run(() =>
      useKeyboard({
        enabled,
        keyboardTarget,
        onFocusSearch,
        onPreviousPlan,
      })
    )

    keyboardTarget.dispatch({ key: '/', target: { tagName: 'INPUT' } as HTMLElement })
    keyboardTarget.dispatch({ key: 'ArrowLeft', ctrlKey: true })

    enabled.value = false
    keyboardTarget.dispatch({ key: 'ArrowLeft' })

    expect(onFocusSearch).not.toHaveBeenCalled()
    expect(onPreviousPlan).not.toHaveBeenCalled()

    scope.stop()
  })

  it('leaves keys to focused controls that use them', () => {
    vi.stubGlobal('getComputedStyle', ({ overflowX }: { overflowX: string }) => ({ overflowX }))
    const keyboardTarget = createKeyboardTargetMock()
    const pressed: string[] = []
    const scope = effectScope()
    scope.run(() =>
      useKeyboard({
        keyboardTarget,
        onPreviousPlan: () => pressed.push('previous'),
        onNextPlan: () => pressed.push('next'),
        onBackToIndex: () => pressed.push('back'),
      })
    )
    const press = (target: object | null, options: Partial<KeyboardEvent> = {}): string[] => {
      pressed.length = 0
      for (const key of ['ArrowLeft', 'ArrowRight', 'Escape']) {
        keyboardTarget.dispatch({ ...options, key, target: target as EventTarget | null })
      }
      return [...pressed]
    }
    const all = ['previous', 'next', 'back']
    const box = { tagName: 'PRE', clientWidth: 100, scrollWidth: 300, overflowX: 'auto' }

    expect(press(null)).toEqual(all)
    expect(press({ tagName: 'BUTTON' })).toEqual(all)
    expect(press({ tagName: 'INPUT' })).toEqual([])
    expect(press({ tagName: 'SELECT' })).toEqual([])
    expect(press({ tagName: 'DIV', isContentEditable: true })).toEqual([])

    // Wide code scrolls with the arrows, but does nothing with Escape.
    expect(press(box)).toEqual(['back'])
    expect(press({ tagName: 'A', parentElement: box })).toEqual(['back'])
    expect(press({ ...box, scrollWidth: 100 })).toEqual(all)
    expect(press({ ...box, overflowX: 'hidden' })).toEqual(all)

    // Extends a selection.
    expect(press(null, { shiftKey: true })).toEqual(['back'])

    scope.stop()
    vi.unstubAllGlobals()
  })

  it('leaves keys without a handler to the browser and other listeners', () => {
    const keyboardTarget = createKeyboardTargetMock()
    const preventDefault = vi.fn()
    const scope = effectScope()
    scope.run(() => useKeyboard({ keyboardTarget, onBackToIndex: () => undefined }))

    for (const key of ['/', 'ArrowLeft', 'ArrowRight', 'a']) {
      keyboardTarget.dispatch({ key, preventDefault })
    }
    expect(preventDefault).not.toHaveBeenCalled()

    keyboardTarget.dispatch({ key: 'Escape', preventDefault })
    expect(preventDefault).toHaveBeenCalledTimes(1)
    scope.stop()
  })

  it('removes listeners on cleanup', () => {
    const keyboardTarget = createKeyboardTargetMock()
    const onNextPlan = vi.fn()

    const scope = effectScope()
    const keyboard = scope.run(() =>
      useKeyboard({
        keyboardTarget,
        onNextPlan,
      })
    )

    keyboardTarget.dispatch({ key: 'ArrowRight' })
    expect(onNextPlan).toHaveBeenCalledTimes(1)

    keyboard?.cleanup()
    keyboardTarget.dispatch({ key: 'ArrowRight' })
    expect(onNextPlan).toHaveBeenCalledTimes(1)

    scope.stop()
  })
})
