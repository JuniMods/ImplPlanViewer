import { createSSRApp, h, type Component } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { describe, expect, it } from 'vitest'

import { BaseButton, BaseCard, BaseDisclosure, BaseInput } from '../../../src/components/ui'
import InlineMarkdown from '../../../src/components/detail/InlineMarkdown.vue'
import { renderWithRouter } from '../../support/renderWithRouter'

const render = (component: Component, props: Record<string, unknown>, content = 'Text') =>
  renderToString(createSSRApp({ render: () => h(component, props, () => content) }))

describe('BaseButton', () => {
  it('is a button that does not submit forms by default', async () => {
    expect(await render(BaseButton, {})).toMatch(/^<button type="button" class="base-button"/u)
  })

  it('is a link for external addresses', async () => {
    const html = await render(BaseButton, { href: 'https://example.com', target: '_blank' })

    expect(html).toMatch(/^<a href="https:\/\/example\.com" class="base-button" target="_blank"/u)
  })

  it('is a router link for app routes', async () => {
    const { html } = await renderWithRouter(BaseButton, { props: { to: { name: 'home' } } })

    expect(html).toMatch(/^<a [^>]*href="\/ImplPlanViewer\/"[^>]*class="[^"]*base-button"/u)
  })

  it('is a disabled button instead of a link when disabled', async () => {
    expect(await render(BaseButton, { disabled: true, href: 'https://example.com' })).toMatch(
      /^<button type="button" disabled class="base-button"/u
    )
  })
})

describe('BaseCard', () => {
  it('uses the given element and padding', async () => {
    expect(await render(BaseCard, {})).toMatch(/^<section class="base-card base-card--default"/u)
    expect(await render(BaseCard, { as: 'nav', padding: 'compact' })).toMatch(
      /^<nav class="base-card base-card--compact"/u
    )
  })
})

describe('BaseDisclosure', () => {
  const renderDisclosure = (open?: boolean): Promise<string> =>
    renderToString(
      createSSRApp({
        render: () =>
          h(BaseDisclosure, { open }, { summary: () => 'Title', default: () => 'Body' }),
      })
    )

  it('marks the summary with an arrow and stays closed by default', async () => {
    const html = await renderDisclosure()

    expect(html).toMatch(
      /^<details class="base-disclosure"[^>]*><summary [^>]*><svg [^>]*aria-hidden="true"/u
    )
    expect(html).toContain('Title')
    expect(html).toContain('Body')
    expect(html).not.toMatch(/<details [^>]*\bopen\b/u)
  })

  it('can start open', async () => {
    expect(await renderDisclosure(true)).toMatch(/^<details [^>]*\bopen\b/u)
  })
})

describe('BaseInput', () => {
  it('shows the value and passes attributes to the input', async () => {
    const html = await render(BaseInput, { modelValue: 'plans', type: 'search', id: 'search' })

    expect(html).toMatch(/^<input [^>]*class="base-input"/u)
    expect(html).toContain('type="search"')
    expect(html).toContain('id="search"')
    expect(html).toContain('value="plans"')
  })
})

describe('InlineMarkdown', () => {
  it('formats text without block elements and escapes HTML', async () => {
    const html = await render(InlineMarkdown, { content: '`User.Role` **field** <b>raw</b>' })

    expect(html).toContain('<code class="inline-code">User.Role</code> <strong>field</strong>')
    expect(html).toContain('&lt;b&gt;raw&lt;/b&gt;')
    expect(html).not.toContain('<p>')
  })

  it('shows nested points as a list', async () => {
    const html = await render(InlineMarkdown, { content: 'Paint `wall`\n- **red**\n- white' })

    expect(html).toContain('<div class="inline-markdown markdown"')
    expect(html).toContain('<code class="inline-code">wall</code>')
    expect(html.match(/<li>/gu)).toHaveLength(2)
    expect(html).toContain('<strong>red</strong>')
  })
})
