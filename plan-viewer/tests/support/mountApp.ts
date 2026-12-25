import { createPinia, setActivePinia } from 'pinia'
import { createApp, nextTick, type App } from 'vue'
import { createMemoryHistory } from 'vue-router'
import { onTestFinished, vi } from 'vitest'

import AppRoot from '../../src/App.vue'
import { createAppRouter } from '../../src/router'
import { useAppStatusStore, usePlansStore, useRepositoriesStore } from '../../src/stores'
import type { PlanMetadata, Repository } from '../../src/types'
import { BASE_PATH } from './renderWithRouter'
import { stubSystemTheme } from './stubSystemTheme'

// The app loads these on demand. Loaded here, reading them does not count towards the time a test
// waits for a page, which would make it fail on a busy machine.
import '../../src/utils/parsers/markdownConfig'
import '../../src/views/HomeView.vue'
import '../../src/views/NotFoundView.vue'
import '../../src/views/PlanDetailView.vue'

export interface MountAppOptions {
  path?: string
  repositories?: Repository[]
  plans?: PlanMetadata[]
  /** May fail, then the app starts with an error. */
  loadData?: () => Promise<void>
}

/** Lets pending promises and the rendering that follows them finish. */
export const settle = async (): Promise<void> => {
  await new Promise((resolve) => setImmediate(resolve))
  await nextTick()
}

/** What jsdom lacks because it has no layout. The browser tests check the real thing. */
const stubBrowser = (): void => {
  stubSystemTheme()
  vi.stubGlobal('scrollTo', vi.fn())
  Element.prototype.scrollIntoView = vi.fn()
  Object.defineProperty(document, 'fonts', {
    configurable: true,
    value: { ready: Promise.resolve() },
  })
}

/** Starts the whole app in the document, like `main.ts`, and removes it after the test. */
export const mountApp = async ({
  path = '/',
  repositories = [],
  plans = [],
  loadData,
}: MountAppOptions = {}) => {
  stubBrowser()
  document.body.innerHTML = '<div id="app"></div>'

  const pinia = createPinia()
  setActivePinia(pinia)
  useRepositoriesStore().all = repositories
  usePlansStore().byRepository = Object.groupBy(plans, ({ repository }) => repository) as Record<
    string,
    PlanMetadata[]
  >

  const router = createAppRouter({ history: createMemoryHistory(BASE_PATH), loadData })
  const app: App = createApp(AppRoot).use(pinia).use(router)
  app.config.errorHandler = (error) => useAppStatusStore().failUnexpectedly(error)

  onTestFinished(() => {
    app.unmount()
    vi.useRealTimers()
    vi.unstubAllGlobals()
    localStorage.clear()
    sessionStorage.clear()
  })

  try {
    await router.push(path)
  } catch (error) {
    // The router has reported it to the app. Without `loadData` no test expects an error.
    if (!loadData) {
      throw error
    }
  }
  app.mount('#app')
  await settle()

  return {
    router,
    getAddress: () => router.currentRoute.value.fullPath,
  }
}

/** Finds an element by its test ID and fails with a clear message if there is none. */
export const get = <T extends HTMLElement = HTMLElement>(testId: string): T =>
  query<T>(`[data-testid="${testId}"]`)

export const query = <T extends HTMLElement = HTMLElement>(
  selector: string,
  parent: ParentNode = document
): T => {
  const element = parent.querySelector<T>(selector)
  if (!element) {
    throw new Error(`Nothing matches ${selector}`)
  }
  return element
}

/** Finds a button or link by the text or label that users and screen readers get. */
export const getControl = (name: string | RegExp, parent: ParentNode = document): HTMLElement => {
  const matches = [...parent.querySelectorAll<HTMLElement>('button, a')].filter((element) => {
    const label = element.getAttribute('aria-label') ?? element.textContent.trim()
    return typeof name === 'string' ? label === name : name.test(label)
  })
  if (matches.length !== 1 || !matches[0]) {
    throw new Error(`${matches.length} controls are called ${String(name)}`)
  }
  return matches[0]
}

export const click = async (element: HTMLElement): Promise<void> => {
  element.click()
  await settle()
}

/** Replaces the value of a field like somebody who types or drags. */
export const enter = async (field: HTMLInputElement, value: string): Promise<void> => {
  field.value = value
  field.dispatchEvent(new Event('input', { bubbles: true }))
  await settle()
}

/** Presses a key where the focus is. */
export const press = async (key: string, options: KeyboardEventInit = {}): Promise<Event> => {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...options })
  ;(document.activeElement ?? document.body).dispatchEvent(event)
  await settle()
  return event
}

export const isFocused = (element: Element): boolean => document.activeElement === element
