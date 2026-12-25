import { createSSRApp, defineComponent, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { describe, expect, it, vi } from 'vitest'

import ErrorBoundary from '../../../src/components/common/ErrorBoundary.vue'

const renderBoundary = async (
  template = '<ErrorBoundary><div data-testid="safe-content">Safe</div></ErrorBoundary>'
) =>
  renderToString(
    createSSRApp(
      defineComponent({
        components: { ErrorBoundary },
        template,
      })
    )
  )

describe('ErrorBoundary', () => {
  it('renders slot content while no descendant error occurs', async () => {
    const html = await renderBoundary()

    expect(html).toContain('data-testid="error-boundary-content"')
    expect(html).toContain('data-testid="safe-content"')
    expect(html).not.toContain('data-testid="error-boundary-fallback"')
  })

  it('renders a general message instead of the one of the error', async () => {
    const html = await renderBoundary(`
      <ErrorBoundary :error="new Error('Exploded while rendering')" />
    `)

    expect(html).toContain('data-testid="error-boundary-fallback"')
    expect(html).toContain('Something went wrong')
    expect(html).toContain('An unexpected error occurred while rendering this section.')
    expect(html).not.toContain('Exploded while rendering')
    expect(html).toContain('Try again')
  })
  it('writes caught errors to the console', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const error = new Error('Broken section')
    const BrokenSection = {
      setup: () => {
        throw error
      },
    }

    await renderToString(createSSRApp(() => h(ErrorBoundary, null, () => h(BrokenSection))))

    expect(log).toHaveBeenCalledWith('Rendering failed', error)
    log.mockRestore()
  })
})
