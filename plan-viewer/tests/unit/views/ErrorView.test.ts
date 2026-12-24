import { describe, expect, it } from 'vitest'

import ErrorView from '../../../src/views/ErrorView.vue'
import { BASE_PATH, renderWithRouter } from '../../support/renderWithRouter'

const renderErrorView = async (path = '/error'): Promise<string> =>
  (await renderWithRouter(ErrorView, { path })).html

describe('ErrorView', () => {
  it('renders a fallback page with a home link', async () => {
    const html = await renderErrorView()

    expect(html).toContain('data-testid="error-view"')
    expect(html).toContain('Something went wrong')
    expect(html).toContain('data-testid="error-view-home-link"')
    expect(html).toContain(`href="${BASE_PATH}"`)
  })

  it('renders error details when a query message is present', async () => {
    const html = await renderErrorView('/error?message=Manifest%20missing')

    expect(html).toContain('data-testid="error-view-details"')
    expect(html).toContain('Manifest missing')
  })
})
