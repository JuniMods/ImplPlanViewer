import { createSSRApp, defineComponent } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { describe, expect, it } from 'vitest'

import SuccessCriteria from '../../../../src/components/detail/SuccessCriteria.vue'
import type { ChecklistItem } from '../../../../src/types'

const renderCriteria = async (criteria: ChecklistItem[]): Promise<string> => {
  const root = defineComponent({
    components: { SuccessCriteria },
    setup() {
      return { criteria }
    },
    template: '<SuccessCriteria :criteria="criteria" />',
  })

  return renderToString(createSSRApp(root))
}

describe('SuccessCriteria', () => {
  it('renders criteria checklist with progress summary', async () => {
    const html = await renderCriteria([
      { text: 'Unit deliverable is implemented', completed: true },
      { text: 'Behavior matches intended scope', completed: false },
      { text: 'Dependency contracts are satisfied', completed: true },
    ])

    expect(html).toContain('data-testid="success-criteria"')
    expect(html).toContain('Success Criteria')
    expect(html).toContain('2/3 criteria complete (67%)')
    expect(html).toContain('data-testid="success-criteria-progressbar"')
    expect(html).toContain('aria-valuenow="67"')
    expect(html).toContain('width:67%')
    expect(html).toContain('Unit deliverable is implemented')
    expect(html).toContain('Behavior matches intended scope')
    expect(html).toContain('Dependency contracts are satisfied')
    expect(html).toContain('✓')
    expect(html).toContain('○')
    expect(html.match(/>Done:</gu)).toHaveLength(2)
    expect(html.match(/>Open:</gu)).toHaveLength(1)
  })

  it('renders empty state when criteria are missing', async () => {
    const html = await renderCriteria([])

    expect(html).toContain('No success criteria available yet.')
    expect(html).toContain('data-testid="success-criteria-empty"')
    expect(html).toContain('No success criteria defined.')
    expect(html).not.toContain('role="progressbar"')
  })

  it('does not count criteria without a checkbox as open', async () => {
    const withoutStatus = await renderCriteria([{ text: 'Looks nice', completed: null }])
    expect(withoutStatus).toContain('1 criteria, status unknown')
    expect(withoutStatus).toContain('–')
    expect(withoutStatus).not.toContain('role="progressbar"')

    const mixed = await renderCriteria([
      { text: 'Looks nice', completed: null },
      { text: 'Works', completed: true },
    ])
    expect(mixed).toContain('1/1 criteria complete (100%)')
  })
})
