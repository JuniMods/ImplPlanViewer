import { START_LOCATION, type RouteLocationNormalizedLoaded } from 'vue-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useMarkdownHtml } from '../../../src/composables/useMarkdownHtml'
import { showNavigationTarget } from '../../../src/router/navigationTarget'

class ElementStub {
  tabIndex = -1
  readonly blur = vi.fn()
  readonly focus = vi.fn()
  readonly scrollIntoView = vi.fn()
  readonly setAttribute = vi.fn()
  private readonly heading: ElementStub | null

  constructor(heading: ElementStub | null = null) {
    this.heading = heading
  }

  querySelector(): ElementStub | null {
    return this.heading
  }
}

const toRoute = (path: string, hash = ''): RouteLocationNormalizedLoaded => ({
  ...START_LOCATION,
  path,
  hash,
})

describe('showNavigationTarget', () => {
  let title: ElementStub
  let sectionTitle: ElementStub
  let section: ElementStub
  let isTyping: boolean
  let browserWindow: EventTarget & { scrollTo: ReturnType<typeof vi.fn> }

  beforeEach(() => {
    title = new ElementStub()
    sectionTitle = new ElementStub()
    section = new ElementStub(sectionTitle)
    isTyping = false
    browserWindow = Object.assign(new EventTarget(), { scrollTo: vi.fn() })

    const elements: Record<string, ElementStub> = {
      'main-content': new ElementStub(title),
      'plan-notes': section,
    }
    vi.stubGlobal('window', browserWindow)
    vi.stubGlobal('document', {
      activeElement: { matches: () => isTyping },
      fonts: { ready: Promise.resolve() },
      getElementById: (id: string) => elements[id] ?? null,
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  /** Starts a render that ends when the returned function is called. */
  const renderMarkdown = (): (() => void) => {
    let finish = (): void => undefined
    useMarkdownHtml(() => new Promise((resolve) => (finish = () => resolve('<p>Text</p>'))), 'Text')
    return () => finish()
  }

  it('starts a new page at the top and moves the focus to its title', async () => {
    const result = await showNavigationTarget(toRoute('/a/b/002'), toRoute('/a/b/001'), null)

    expect(result).toBe(false)
    expect(browserWindow.scrollTo).toHaveBeenCalledExactlyOnceWith(0, 0)
    expect(title.setAttribute).toHaveBeenCalledWith('tabindex', '-1')
    // Without the blur nobody hears the new text of a title that already has the focus.
    expect(title.blur).toHaveBeenCalledBefore(title.focus)
    expect(title.focus).toHaveBeenCalledWith({ preventScroll: true })
  })

  it('leaves the focus alone on the first page and when only the filters change', async () => {
    await showNavigationTarget(toRoute('/a/b'), START_LOCATION, null)
    await showNavigationTarget(toRoute('/a/b'), toRoute('/a/b'), null)

    expect(title.focus).not.toHaveBeenCalled()
  })

  it('does not take the focus from somebody who is typing', async () => {
    isTyping = true
    await showNavigationTarget(toRoute('/a/c'), toRoute('/a/b'), null)

    expect(title.focus).not.toHaveBeenCalled()
  })

  it('scrolls to a linked section again once the Markdown above it is visible', async () => {
    const finish = renderMarkdown()
    const navigation = showNavigationTarget(toRoute('/a/b/1', '#plan-notes'), START_LOCATION, null)

    expect(section.scrollIntoView).toHaveBeenCalledOnce()
    expect(sectionTitle.focus).toHaveBeenCalledOnce()

    finish()
    await navigation
    expect(section.scrollIntoView).toHaveBeenCalledTimes(2)
    expect(browserWindow.scrollTo).not.toHaveBeenCalled()
  })

  it('returns to the last position, also between sections', async () => {
    const position = { left: 0, top: 900 }
    const finish = renderMarkdown()
    const page = toRoute('/a/b/1')
    const navigation = showNavigationTarget(toRoute('/a/b/1', '#plan-notes'), page, position)
    finish()
    await navigation

    expect(browserWindow.scrollTo.mock.calls).toEqual([[position], [position]])
    expect(section.scrollIntoView).not.toHaveBeenCalled()
  })

  it.each(['wheel', 'touchmove', 'pointerdown', 'keydown'])(
    'does not scroll again after the user acted (%s)',
    async (type) => {
      const finish = renderMarkdown()
      const target = toRoute('/a/b/1', '#plan-notes')
      const navigation = showNavigationTarget(target, START_LOCATION, null)

      browserWindow.dispatchEvent(new Event(type))
      finish()
      await navigation
      expect(section.scrollIntoView).toHaveBeenCalledOnce()
    }
  )

  it('does not scroll the next page to the section of the previous one', async () => {
    const finish = renderMarkdown()
    const target = toRoute('/a/b/1', '#plan-notes')
    const navigation = showNavigationTarget(target, START_LOCATION, null)
    await showNavigationTarget(toRoute('/a/b/2'), target, null)

    finish()
    await navigation
    expect(section.scrollIntoView).toHaveBeenCalledOnce()
  })
})
