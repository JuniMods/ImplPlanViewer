import { createPinia, setActivePinia } from 'pinia'
import { createSSRApp, type Component } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createMemoryHistory } from 'vue-router'

import { createAppRouter } from '../../src/router'

/** Same base path as the live site, so tests notice links that ignore it. */
export const BASE_PATH = '/ImplPlanViewer/'

export interface RenderWithRouterOptions {
  path?: string
  props?: Record<string, unknown>
  /** Fills the stores before the first navigation. */
  seed?: () => void
}

export const renderWithRouter = async (
  component: Component,
  { path = '/', props = {}, seed }: RenderWithRouterOptions = {}
) => {
  const pinia = createPinia()
  setActivePinia(pinia)
  seed?.()

  const router = createAppRouter({ history: createMemoryHistory(BASE_PATH) })
  await router.push(path)
  await router.isReady()

  const app = createSSRApp(component, props)
  app.use(pinia).use(router)

  return { html: await renderToString(app), router }
}
