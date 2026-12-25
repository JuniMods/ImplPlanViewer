import { describe, expect, it } from 'vitest'

import { checkPlan } from '../../../../src/utils/validators/plan'
import { createPlan } from '../../../support/createPlan'

describe('plan validator', () => {
  it('accepts a plan with and without optional values', () => {
    expect(checkPlan(createPlan())).toEqual([])
    expect(checkPlan(createPlan({ type: 'unknown', priority: 'unknown' }))).toEqual([])
    expect(
      checkPlan(
        createPlan({
          completionPercentage: 40,
          proposedChanges: [
            { heading: 'Roof', emoji: '🏠', what: 'a', why: 'b', how: 'c', details: 'd' },
          ],
          implementationSteps: [
            { number: 1, name: 'Paint', steps: [{ text: 'Buy paint', completed: null }] },
          ],
          successCriteria: [{ text: 'It is red', completed: false }],
          scopeAreas: [{ name: 'Garden', source: 'frontmatter', changeType: 'add', mentions: 2 }],
          sourceUrl: 'https://example.com/plan.md',
          createdAt: '2026-01-01T00:00:00Z',
          updatedAt: '2026-01-02T00:00:00+01:00',
        })
      )
    ).toEqual([])
  })

  it.each([
    ['id', ''],
    ['number', 'abc'],
    ['number', -1],
    ['title', ' '],
    ['type', 'invalid'],
    ['scope', ' '],
    ['priority', 42],
    ['completionPercentage', 900],
    ['completionPercentage', '50'],
    ['objective', null],
    ['successCriteria', 'nope'],
    ['sourceUrl', 'javascript:void 0'],
    ['createdAt', 'yesterday'],
    ['updatedAt', '2026-13-01T00:00:00Z'],
  ])('rejects %s = %j', (field, value) => {
    expect(checkPlan({ ...createPlan(), [field]: value }).map((issue) => issue.path)).toEqual([
      field,
    ])
  })

  it('names the position of nested problems', () => {
    const plan = {
      ...createPlan(),
      implementationSteps: [{ number: 1, name: 'Paint', steps: [{ text: 'Buy', completed: 'x' }] }],
    }

    expect(checkPlan(plan)).toEqual([
      { path: 'implementationSteps[0].steps[0].completed', message: 'must be boolean' },
    ])
  })

  it('rejects free text in a plan that withholds it', () => {
    expect(checkPlan(createPlan({ freeTextWithheld: true }))).toEqual([])
    expect(checkPlan(createPlan({ freeTextWithheld: false, notes: 'Text' }))).toEqual([])

    const texts = { objective: 'a', objectiveExcerpt: 'a', currentState: 'b', notes: 'c' }
    const issues = checkPlan(createPlan({ freeTextWithheld: true, ...texts }))
    expect(issues.map((issue) => issue.path)).toEqual(Object.keys(texts))
  })

  it('requires every field except for links and dates', () => {
    expect(checkPlan({}).map((issue) => issue.path)).toEqual(Object.keys(createPlan()))
  })
})
