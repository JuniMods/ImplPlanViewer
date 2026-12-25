import { createSSRApp, defineComponent } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { describe, expect, it } from 'vitest'

import PlanCard from '../../../../src/components/plan/PlanCard.vue'
import { PlanType, Priority, type PlanMetadata } from '../../../../src/types'
import { createPlan } from '../../../support/createPlan'
import { renderWithRouter } from '../../../support/renderWithRouter'

const renderCard = async (plan: PlanMetadata, compact = false): Promise<string> => {
  const root = defineComponent({
    components: { PlanCard },
    setup() {
      return { plan, compact }
    },
    template: '<PlanCard :plan="plan" :compact="compact" />',
  })

  return renderToString(createSSRApp(root))
}

describe('PlanCard', () => {
  it('counts the warnings of a plan', async () => {
    const complete = await renderCard(createPlan())
    const incomplete = await renderCard(createPlan({ validationIssues: ['No type', 'No scope'] }))

    expect(complete).not.toContain('data-testid="plan-card-warnings"')
    expect(incomplete).toMatch(/plan-card-warnings.*2\s+warnings/su)
  })

  it('renders plan content with badges and progress details', async () => {
    const html = await renderCard(
      createPlan({
        type: PlanType.FEATURE,
        priority: Priority.HIGH,
        scope: 'Frontend',
        number: 5,
        title: 'Implement plan list card rendering with metadata details',
        objectiveExcerpt:
          'Provide a quick overview of each plan so users can scan list items effectively.',
        repository: 'JuniMods/ImplPlanViewer',
        updatedAt: '2026-04-04T08:00:00.000Z',
        completionPercentage: 63,
      })
    )

    expect(html).toContain('data-testid="plan-card"')
    expect(html).toContain('#005')
    expect(html).toContain('Feature')
    expect(html).toContain('High')
    expect(html).toContain('Frontend')
    expect(html).toContain('Implement plan list card rendering with metadata details')
    expect(html).toContain('JuniMods/ImplPlanViewer')
    expect(html).toContain('2026-04-04')
    expect(html).toContain('63%')
    expect(html).toContain('plan-card--plan-feature')
  })

  it('names missing values unknown instead of inventing them', async () => {
    const html = await renderCard(createPlan({ number: 0, completionPercentage: null }))

    expect(html).toContain('#---')
    expect(html).toContain('No objective summary available.')
    expect(html).toContain('Unknown date')
    expect(html).toMatch(/class="plan-card__progress-value"[^>]*>Unknown</u)
    expect(html).not.toContain('0%<')
  })

  it('does not call a withheld objective missing', async () => {
    const html = await renderCard(createPlan({ freeTextWithheld: true }))

    expect(html).not.toContain('No objective summary available.')
    expect(html).not.toContain('plan-card__objective')
  })

  it('splits the scope like the detail page and limits its length', async () => {
    const long = 'Calibration of all corridors and their emergency procedures'
    const html = await renderCard(
      createPlan({ scope: `\`web/panel\`, ${long} (north, south), Telemetry, Logs` })
    )

    expect(html.match(/plan-badge--scope/gu)).toHaveLength(2)
    expect(html).toContain('web/panel')
    expect(html).not.toContain('`')
    expect(html).toContain('Calibration of all corridors an…')
    expect(html).not.toContain(long)
    expect(html).toMatch(/\+2<span class="sr-only"[^>]*> more scopes</u)
  })

  it('marks the search text', async () => {
    const { html } = await renderWithRouter(PlanCard, {
      props: { plan: createPlan({ title: 'Faster docking', scope: 'Dock' }), highlight: 'DOCK' },
    })
    const marks = [...html.matchAll(/<mark [^>]*>([^<]*)<\/mark>/gu)].map(([, text]) => text)

    expect(marks).toEqual(['dock', 'Dock'])
  })

  it('shows scopes first that the search found', async () => {
    const plan = createPlan({ scope: 'Docking, Telemetry, Logs, Web panel' })
    const getScopes = async (highlight: string): Promise<string[]> => {
      const { html } = await renderWithRouter(PlanCard, { props: { plan, highlight } })
      return [...html.matchAll(/plan-badge--scope"[^>]*>(.*?)<\/span>/gu)].map(([, text]) =>
        text.replace(/<[^>]*>/gu, '')
      )
    }

    expect(await getScopes('')).toEqual(['Docking', 'Telemetry'])
    expect(await getScopes('PANEL')).toEqual(['Web panel', 'Docking'])
  })

  it('is a real link to the plan without overriding the article role', async () => {
    const plan = createPlan({ title: 'Linked plan' })
    const { html } = await renderWithRouter(PlanCard, {
      props: {
        plan,
        to: { name: 'plan-detail', params: { owner: 'o', repo: 'r', planId: '001' } },
      },
    })

    expect(html).toMatch(/<a href="\/ImplPlanViewer\/o\/r\/001"[^>]*>(?:<!--.*?-->)*Linked plan</u)
    expect(html).not.toContain('role="button"')
    expect(html).not.toContain('tabindex')
  })
})
