import { describe, expect, it } from 'vitest'

import { parseSections } from '../../../src/utils/parsers/sections'

const EMPTY_SECTIONS = {
  objective: '',
  currentState: '',
  proposedChanges: '',
  implementationSteps: '',
  testingStrategy: '',
  rollout: '',
  successCriteria: '',
  notes: '',
}

const PLAN = `
# Implementation Plan: Demo

## Problem / Objective
Primary objective content.

---

## Current State
Current state details.

## Proposed Changes
Planned changes.

## Implementation Steps
- [ ] Step one

## Testing Strategy
Run parser tests.

## Rollout
Ship after validation.

## Success Criteria
- [ ] Criteria one

## Notes
Additional context.

---
`

const SECTIONS = {
  objective: 'Primary objective content.',
  currentState: 'Current state details.',
  proposedChanges: 'Planned changes.',
  implementationSteps: '- [ ] Step one',
  testingStrategy: 'Run parser tests.',
  rollout: 'Ship after validation.',
  successCriteria: '- [ ] Criteria one',
  notes: 'Additional context.',
}

describe('parseSections', () => {
  it('extracts all supported h2 sections without the separators between them', () => {
    expect(parseSections(PLAN)).toEqual({ sections: SECTIONS, unknownHeadings: [] })
  })

  it('reads Windows line endings', () => {
    expect(parseSections(PLAN.replaceAll('\n', '\r\n')).sections).toEqual(SECTIONS)
  })

  it('accepts other spellings and reports unknown sections', () => {
    const result = parseSections(`
## problem/objective
Objective text.

## 5. Testing
Validate through tests.

## Success criteria ✅
- [x] Done

## Open Questions
- [ ] Not a criterion

## Approach
Change it.
`)

    expect(result).toEqual({
      sections: {
        ...EMPTY_SECTIONS,
        objective: 'Objective text.',
        testingStrategy: 'Validate through tests.',
        successCriteria: '- [x] Done',
        proposedChanges: 'Change it.',
      },
      unknownHeadings: ['Open Questions'],
    })
  })

  it('ignores headings in code blocks and of other levels', () => {
    const { sections } = parseSections(`
## Success Criteria
- [x] Real

\`\`\`md
## Success Criteria
- [ ] Example
\`\`\`

### Notes
`)

    expect(sections.successCriteria).toContain('- [x] Real')
    expect(sections.successCriteria).toContain('- [ ] Example')
    expect(sections.notes).toBe('')
  })

  it('joins the content if a supported section appears multiple times', () => {
    const { sections } = parseSections('## Notes\nFirst note.\n\n## Notes\nSecond note.')

    expect(sections.notes).toBe('First note.\n\n\nSecond note.')
  })
})
