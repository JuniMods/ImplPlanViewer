import { START_LOCATION, type RouterScrollBehavior } from 'vue-router'

import { waitForMarkdown } from '../composables/useMarkdownHtml'

const USER_SCROLL_EVENTS = ['wheel', 'touchmove', 'pointerdown', 'keydown']

let latestNavigation = 0

export const focusHeading = (container: HTMLElement): void => {
  // The first match counts. A collapsible section has its heading in the summary.
  const target = container.querySelector<HTMLElement>('summary, h1, h2') ?? container

  if (target.tabIndex < 0) {
    target.setAttribute('tabindex', '-1')
  }

  // Two plans share one heading element. Without a new focus nobody hears that its text changed.
  target.blur()
  target.focus({ preventScroll: true })
}

/** Whoever types in the header stays there. Fields of the previous page have lost the focus. */
const isTyping = (): boolean => document.activeElement?.matches('input, textarea, select') ?? false

/** Scrolls again when the page has its final height, unless the user has moved on by then. */
const scrollUntilRendered = async (scroll: () => void): Promise<void> => {
  const navigation = latestNavigation
  const interaction = new AbortController()

  for (const type of USER_SCROLL_EVENTS) {
    window.addEventListener(type, () => interaction.abort(), {
      capture: true,
      passive: true,
      signal: interaction.signal,
    })
  }

  scroll()
  await waitForMarkdown()
  await document.fonts.ready

  if (!interaction.signal.aborted && navigation === latestNavigation) {
    scroll()
  }
  interaction.abort()
}

/**
 * Does what a browser does when it loads a page: shows its beginning, the linked section or the
 * last position, and moves the focus there. The router alone leaves both where they were.
 */
export const showNavigationTarget: RouterScrollBehavior = async (
  to,
  from,
  savedPosition
): Promise<false> => {
  latestNavigation += 1

  const section = to.hash ? document.getElementById(to.hash.slice(1)) : null
  const isNewPage = to.path !== from.path && from !== START_LOCATION
  const focusTarget = section ?? (isNewPage ? document.getElementById('main-content') : null)

  if (focusTarget && !isTyping()) {
    focusHeading(focusTarget)
  }

  if (savedPosition) {
    await scrollUntilRendered(() => window.scrollTo(savedPosition))
  } else if (section) {
    await scrollUntilRendered(() => section.scrollIntoView())
  } else {
    window.scrollTo(0, 0)
  }

  // Everything is done, so the router must not scroll as well.
  return false
}
