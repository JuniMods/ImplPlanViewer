import { getCurrentScope, onScopeDispose, toValue, type MaybeRefOrGetter } from 'vue'

type KeyboardListener = (event: KeyboardEvent) => void

type KeyboardEventTarget = {
  addEventListener: (type: 'keydown', listener: KeyboardListener) => void
  removeEventListener: (type: 'keydown', listener: KeyboardListener) => void
}

const INPUT_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT'])

const hasModifierKey = (event: KeyboardEvent): boolean =>
  event.altKey || event.ctrlKey || event.metaKey

const isEditable = ({ isContentEditable, tagName }: HTMLElement): boolean =>
  isContentEditable || INPUT_TAGS.has(tagName?.toUpperCase())

/** Wide code blocks and tables scroll with the arrow keys once they have the focus. */
const isWithinHorizontalScroller = (target: HTMLElement): boolean => {
  for (let element: HTMLElement | null = target; element; element = element.parentElement) {
    if (
      element.scrollWidth > element.clientWidth &&
      /auto|scroll/u.test(getComputedStyle(element).overflowX)
    ) {
      return true
    }
  }

  return false
}

/** Controls that handle a key themselves come first. */
const isKeyInUse = ({ key, shiftKey, target }: KeyboardEvent): boolean => {
  const element = target as HTMLElement | null
  const isArrow = key === 'ArrowLeft' || key === 'ArrowRight'

  return (
    // Extends a text selection.
    (isArrow && shiftKey) ||
    (element !== null && (isEditable(element) || (isArrow && isWithinHorizontalScroller(element))))
  )
}

export interface UseKeyboardOptions {
  enabled?: MaybeRefOrGetter<boolean>
  keyboardTarget?: KeyboardEventTarget | null
  onFocusSearch?: () => void
  onPreviousPlan?: () => void
  onNextPlan?: () => void
  onBackToIndex?: () => void
}

export interface UseKeyboardResult {
  handleKeydown: KeyboardListener
  cleanup: () => void
}

const getDefaultKeyboardTarget = (): KeyboardEventTarget | null => {
  if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
    return null
  }

  return window
}

export const useKeyboard = (options: UseKeyboardOptions = {}): UseKeyboardResult => {
  const keyboardTarget = options.keyboardTarget ?? getDefaultKeyboardTarget()
  const isEnabled = (): boolean => toValue(options.enabled ?? true)

  const handleKeydown: KeyboardListener = (event) => {
    if (!isEnabled() || event.defaultPrevented || hasModifierKey(event) || isKeyInUse(event)) {
      return
    }

    switch (event.key) {
      case '/':
        event.preventDefault()
        options.onFocusSearch?.()
        break
      case 'ArrowLeft':
        event.preventDefault()
        options.onPreviousPlan?.()
        break
      case 'ArrowRight':
        event.preventDefault()
        options.onNextPlan?.()
        break
      case 'Escape':
        event.preventDefault()
        options.onBackToIndex?.()
        break
      default:
        break
    }
  }

  if (keyboardTarget) {
    keyboardTarget.addEventListener('keydown', handleKeydown)
  }

  const cleanup = (): void => {
    if (keyboardTarget) {
      keyboardTarget.removeEventListener('keydown', handleKeydown)
    }
  }

  if (getCurrentScope()) {
    onScopeDispose(cleanup)
  }

  return {
    handleKeydown,
    cleanup,
  }
}
