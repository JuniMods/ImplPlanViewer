import { describe, expect, it } from 'vitest'

import type { AppError } from '../../../src/stores'
import ErrorView from '../../../src/views/ErrorView.vue'
import NotFoundView from '../../../src/views/NotFoundView.vue'
import { BASE_PATH, renderWithRouter } from '../../support/renderWithRouter'

const renderError = async (error: AppError): Promise<string> =>
  (await renderWithRouter(ErrorView, { props: { error } })).html

describe('ErrorView', () => {
  it.each([
    ['load', 'The page could not be loaded'],
    ['data', 'The plans could not be loaded'],
    ['unexpected', 'Something went wrong'],
  ] as const)('announces an error of the kind "%s" and offers another try', async (kind, title) => {
    const html = await renderError({ kind })

    expect(html).toMatch(new RegExp(`role="alert"[^>]*><h1[^>]*>${title}<`, 'u'))
    expect(html).toContain('Try again')
    expect(html).not.toContain('data-testid="error-view-details"')
  })

  it('says what is wrong with the data', async () => {
    const html = await renderError({ kind: 'data', details: ['a.json: is empty'] })

    expect(html).toContain('a.json: is empty')
  })

  it('leads back to the plans', async () => {
    expect(await renderError({ kind: 'unexpected' })).toContain(`href="${BASE_PATH}"`)
  })

  it('says how to get data for a local copy, where no other page would work', async () => {
    const html = await renderError({ kind: 'data' })

    expect(html).toContain('npm run data:demo')
    expect(html).not.toContain('data-testid="error-view-home-link"')
  })

  it('has no address, so nobody can put a text of their own on the page', async () => {
    const { html, router } = await renderWithRouter(NotFoundView, {
      path: '/error?message=Call%20this%20number',
    })

    expect(router.currentRoute.value.name).toBe('not-found')
    expect(html).not.toContain('Call this number')
  })
})
