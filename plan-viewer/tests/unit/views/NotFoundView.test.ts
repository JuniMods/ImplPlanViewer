import { describe, expect, it } from 'vitest'

import NotFoundView from '../../../src/views/NotFoundView.vue'
import { BASE_PATH, renderWithRouter } from '../../support/renderWithRouter'

describe('NotFoundView', () => {
  it('renders a 404 page with a link back to home', async () => {
    const { html } = await renderWithRouter(NotFoundView, { path: '/404' })

    expect(html).toContain('data-testid="not-found-view"')
    expect(html).toContain('404 — Page not found')
    expect(html).toContain('data-testid="not-found-home-link"')
    expect(html).toContain(`href="${BASE_PATH}"`)
  })
})
