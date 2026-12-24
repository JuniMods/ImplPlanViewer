import { describe, expect, it } from 'vitest'

import { parseProposedChanges } from '../../../src/utils/parsers/proposedChanges'

describe('parseProposedChanges', () => {
  it('parses numbered proposed changes with what/why/how values', () => {
    const result = parseProposedChanges(`
### 1. Authentication Module 🔐

- **What:** Add JWT-based authentication
- **Why:** Current session-based auth doesn't scale
- **How:** Use passport.js with JWT strategy

---

### 2. CI Pipeline
- **What:** Add lint and test stages
- **Why:** Catch regressions earlier
- **How:** Run npm run lint and npm run test in workflow

---
`)

    expect(result).toEqual({
      changes: [
        {
          heading: 'Authentication Module',
          emoji: '🔐',
          what: 'Add JWT-based authentication',
          why: "Current session-based auth doesn't scale",
          how: 'Use passport.js with JWT strategy',
        },
        {
          heading: 'CI Pipeline',
          what: 'Add lint and test stages',
          why: 'Catch regressions earlier',
          how: 'Run npm run lint and npm run test in workflow',
        },
      ],
      introduction: '',
    })
  })

  it('supports multi-line values, nested points and other spellings of the fields', () => {
    const { changes } = parseProposedChanges(`
### 1. Rendering
- **WHAT:** Replace plain text renderer
  with markdown-it for richer output
- **Why**: Preserve intended formatting

  including nested bullet lists
- **how:**
    - Introduce a renderer utility
      - **What:** nested labels stay here
    - Wire it in
`)

    expect(changes).toEqual([
      {
        heading: 'Rendering',
        what: 'Replace plain text renderer\nwith markdown-it for richer output',
        why: 'Preserve intended formatting\n\nincluding nested bullet lists',
        how: '- Introduce a renderer utility\n  - **What:** nested labels stay here\n- Wire it in',
      },
    ])
  })

  it('keeps empty fields empty instead of reading the next one', () => {
    const { changes } = parseProposedChanges('### Shed\n- **What:**\n- **Why:**\n- **How:** Paint')

    expect(changes).toEqual([{ heading: 'Shed', what: '', why: '', how: 'Paint' }])
  })

  it('collects text without a known label in the details', () => {
    const { changes } = parseProposedChanges(`
### 1. Shed
- **What/How:** Paint it
  - red
- **Why:** It is grey.
- Test: look at it

### 2. Fence
- Two metres
- Wood

### 3. Gate
- **How:**
- Dig
- Mount
`)

    expect(changes).toEqual([
      {
        heading: 'Shed',
        what: '',
        why: 'It is grey.',
        how: '',
        details: '- **What/How:** Paint it\n  - red\n\n- Test: look at it',
      },
      { heading: 'Fence', what: '', why: '', how: '', details: '- Two metres\n- Wood' },
      { heading: 'Gate', what: '', why: '', how: '- Dig\n- Mount' },
    ])
  })

  it('reads a section without headings as a single change', () => {
    expect(parseProposedChanges('Paint it red.\n\n- **Why:** It is grey.')).toEqual({
      changes: [{ heading: '', what: '', why: 'It is grey.', how: '', details: 'Paint it red.' }],
      introduction: '',
    })
    expect(parseProposedChanges('')).toEqual({ changes: [], introduction: '' })
  })

  it('returns an introduction separately instead of as an empty change', () => {
    const result = parseProposedChanges('Two parts.\n\n### Shed\n- **What:** Paint')

    expect(result.introduction).toBe('Two parts.')
    expect(result.changes.map((change) => change.heading)).toEqual(['Shed'])
  })

  it('ignores headings in code blocks and deeper headings', () => {
    const { changes } = parseProposedChanges(`
### Shed
- **How:** Like this:

  \`\`\`md
  ### Fake
  - **What:** Example
  \`\`\`

#### Tools
Brush
`)

    expect(changes).toHaveLength(1)
    expect(changes[0]?.how).toContain('### Fake')
    expect(changes[0]?.how).toContain('Brush')
    expect(changes[0]?.what).toBe('')
  })

  it('separates trailing emojis unless nothing else is left', () => {
    const { changes } = parseProposedChanges('### 1. Shed 🦆 ✅\n### 🧪')

    expect(changes.map(({ heading, emoji }) => [heading, emoji])).toEqual([
      ['Shed', '🦆 ✅'],
      ['🧪', undefined],
    ])
  })

  it.each([
    ['1. Storage', 'Storage'],
    ['2) Storage', 'Storage'],
    ['1.1 Storage', '1.1 Storage'],
    ['2. 2.0 migration', '2.0 migration'],
    ['2.0 migration', '2.0 migration'],
    ['3.', '3.'],
  ])('removes only a list number from the heading %s', (heading, expected) => {
    expect(parseProposedChanges(`### ${heading}`).changes[0]?.heading).toBe(expected)
  })
})
