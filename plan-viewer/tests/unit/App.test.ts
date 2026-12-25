/* eslint-disable vue/one-component-per-file */
import { createPinia, type Pinia } from 'pinia'
import { createSSRApp, defineComponent, type Component } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createMemoryHistory } from 'vue-router'
import { describe, expect, it, vi } from 'vitest'

import App from '../../src/App.vue'
import { createAppRouter } from '../../src/router'
import { useAppStatusStore } from '../../src/stores'

vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-router')>()),
  RouterView: defineComponent({
    name: 'RouterViewStub',
    template: '<div data-testid="router-view" />',
  }),
}))

const renderApp = async (rootComponent: Component, configure?: (pinia: Pinia) => void) => {
  const app = createSSRApp(rootComponent)
  const pinia = createPinia()
  configure?.(pinia)
  app.use(pinia)
  app.use(createAppRouter({ history: createMemoryHistory() }))
  return renderToString(app)
}

describe('App layout wrapper', () => {
  it('renders default header/footer and router content', async () => {
    const html = await renderApp(App)

    expect(html).toContain('Implementation Plan Viewer')
    expect(html).toContain('Built for AI-assisted development workflows')
    expect(html).toContain('Skip to main content')
    expect(html).toContain('id="main-content"')
    expect(html).toContain('data-testid="error-boundary"')
    expect(html).toContain('data-testid="router-view"')
  })

  it('allows custom header/footer slot content overrides', async () => {
    const WrappedApp = defineComponent({
      components: { App },
      template: `
        <App>
          <template #header>
            <div data-testid="custom-header">Custom Header</div>
          </template>
          <template #footer>
            <div data-testid="custom-footer">Custom Footer</div>
          </template>
        </App>
      `,
    })

    const html = await renderApp(WrappedApp)

    expect(html).toContain('data-testid="custom-header"')
    expect(html).toContain('data-testid="custom-footer"')
    expect(html).not.toContain('Implementation Plan Viewer')
    expect(html).not.toContain('Built for AI-assisted development workflows')
  })
  it('shows a placeholder until the first page is there', async () => {
    const loading = await renderApp(App)
    const loaded = await renderApp(App, (pinia) => {
      useAppStatusStore(pinia).isLoading = false
    })

    expect(loading).toContain('loading-skeleton')
    expect(loaded).not.toContain('loading-skeleton')
  })

  it('shows an error instead of the page', async () => {
    const html = await renderApp(App, (pinia) => {
      useAppStatusStore(pinia).fail({ kind: 'load' })
    })

    expect(html).toContain('data-testid="error-view"')
    expect(html).not.toContain('data-testid="router-view"')
    expect(html).not.toContain('loading-skeleton')
  })
})
