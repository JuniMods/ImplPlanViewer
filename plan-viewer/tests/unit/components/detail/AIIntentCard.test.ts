import { createSSRApp, defineComponent } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { describe, expect, it } from 'vitest'

import AIIntentCard from '../../../../src/components/detail/AIIntentCard.vue'
import type { ProposedChange } from '../../../../src/types'

const renderCard = async (props: { change: ProposedChange; index: number }): Promise<string> => {
  const root = defineComponent({
    components: { AIIntentCard },
    setup() {
      return { props }
    },
    template: '<AIIntentCard :change="props.change" :index="props.index" />',
  })

  return renderToString(createSSRApp(root))
}

describe('AIIntentCard', () => {
  it('renders heading and markdown sections for what/why/how', async () => {
    const html = await renderCard({
      index: 0,
      change: {
        heading: 'Authentication Module',
        emoji: '🔐',
        what: 'Add [JWT](https://example.com/auth) tokens.',
        why: 'Reduce reliance on `session` state.',
        how: 'Use `passport-jwt` and middleware.',
      },
    })

    expect(html).toContain('data-testid="ai-intent-card"')
    expect(html).toContain('1. Authentication Module')
    expect(html).toContain('🔐')
    expect(html).toMatch(/<details [^>]*\bopen\b/u)
    expect(html).toContain('data-testid="ai-intent-what-content"')
    expect(html).toContain('href="https://example.com/auth"')
    expect(html).toContain('target="_blank"')
    expect(html).toContain('rel="noopener noreferrer"')
    expect(html).toContain('class="inline-code"')
  })

  it('shows text without What, Why or How instead of empty sections', async () => {
    const html = await renderCard({
      index: 0,
      change: { heading: 'Fence', what: '', why: 'Privacy.', how: '', details: '- Two **metres**' },
    })

    expect(html).toContain('data-testid="ai-intent-details-content"')
    expect(html).toMatch(/class="inset markdown"[^>]*data-testid="ai-intent-details-content"/u)
    expect(html).toContain('<strong>metres</strong>')
    expect(html).toContain('Privacy.')
    expect(html).not.toContain('No details provided.')
  })

  it('uses fallbacks when heading or sections are blank and does not auto-expand non-first cards', async () => {
    const html = await renderCard({
      index: 1,
      change: {
        heading: '   ',
        what: '   ',
        why: '   ',
        how: '   ',
      },
    })

    expect(html).toContain('2. Change Area')
    expect(html).toContain('No details provided.')
    expect(html).toContain('<details ')
    expect(html).not.toMatch(/<details [^>]*\bopen\b/u)
  })
})
