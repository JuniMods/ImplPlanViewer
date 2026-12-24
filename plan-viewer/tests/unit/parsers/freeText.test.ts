import { describe, expect, it } from 'vitest'

import type { PlanMetadata } from '../../../src/types'
import { parsePlan } from '../../../src/utils/parsers/planParser'
import { checkPlan } from '../../../src/utils/validators/plan'

const TITLE = `# Implementation Plan: Paint the shed

> **Type:** \`chore\`
> **Scope:** Garden, Shed
> **Priority:** \`high\``

const PUBLIC_SECTIONS = {
  'Proposed Changes': `### 1. Shed
- **What:** Paint it

  \`\`\`md
  ## Notes
  Text of a template
  \`\`\`
- **Why:** Red is easier to find

### 2. Show goals on the fence
- **What:** Add a sign`,
  'Implementation Steps': `1. **Phase 1: Prepare**
   - [x] Copy the template
     \`\`\`md
     ## Current State
     # Problem
     \`\`\`
   - [ ] Clean the wall

### Phase 2: Collect notes
- [ ] Paint the wall`,
  'Testing Strategy': '- Look at it.\n\n```sh\n# Notes\nnpm test\n```\n\n### By hand\nTouch it.',
  Rollout: 'Invite the neighbours.\n---\n\n<!--\n## Notes\nOld\n-->\n\nServe cake.',
  'Success Criteria': '- [x] Paint is there\n- [ ] Shed is red',
}

const MARKER = 'Xylophone'
// Looks like a public section, but it is an example within the free text.
const FREE_TEXT = `${MARKER} one

- ${MARKER} two
- [ ] ${MARKER} three

\`\`\`md
## Rollout
${MARKER} four
\`\`\`

${MARKER} five`

const NAMES = [
  'Notes',
  'Additional Notes',
  'Note on the costs',
  'Current State',
  'Current state (before the change)',
  'Problem / Objective',
  'Problem Statement',
  'Goals',
]

const STYLES: Record<string, (name: string) => string> = {
  'level 1': (name) => `# ${name}`,
  'level 2': (name) => `## ${name}`,
  'level 3': (name) => `### ${name}`,
  'level 4': (name) => `#### ${name}`,
  'level 6': (name) => `###### ${name}`,
  'too many hashes': (name) => `####### ${name}`,
  'no space': (name) => `##${name}`,
  'number, emoji and closing hashes': (name) => `### 7. ${name} 📝 ###`,
  'other markup': (name) => `### <a id="x"></a>**${name}**:`,
  'underlined with dashes': (name) => `${name}\n-----`,
  'underlined with equal signs': (name) => `${name}\n=====`,
  'underlined over two lines': (name) => `${name}\nand more\n---`,
  'underlined quote': (name) => `> ${name}\n> ---`,
  indented: (name) => `     ## ${name}`,
  'in a quote': (name) => `> ## ${name}`,
  'in a list': (name) => `- ### ${name}`,
  'after an invisible character': (name) => `\u200B## ${name}`,
  'after a comment': (name) => `<!-- x --> ## ${name}`,
  'bold line': (name) => `**${name}**`,
  'bold line with colon': (name) => `__${name}:__`,
  'HTML heading': (name) => `<h2 class="x">${name}</h2>`,
  'HTML summary': (name) => `<details><summary>${name}</summary>`,
}

// Somebody forgot to close these. `## Rollout` tells nothing about the text around it either.
const UNCLOSED: Record<string, (heading: string) => string> = {
  'code before a block without language': (heading) => `\`\`\`\ncode\n\n${heading}\n${FREE_TEXT}`,
  'code before a block with language': (heading) => `\`\`\`sh\ncode\n\n${heading}\n${FREE_TEXT}`,
  'code in a list': (heading) => `- a\n  ~~~\n  b\n\n${heading}\n${MARKER}\n~~~\n${MARKER}\n~~~`,
  'comment before another one': (heading) =>
    `<!-- a\n\n${heading}\n${MARKER}\n<!-- b -->\n${MARKER}`,
  'comment before an arrow': (heading) => `<!-- a\n\n${heading}\n${MARKER} --> b\n${MARKER}`,
}

/** Adds the text at the end of one section, or above the first one. */
const createPlan = (added = '', position = -1): string =>
  [TITLE, ...Object.entries(PUBLIC_SECTIONS).map(([name, text]) => `## ${name}\n${text}`)]
    .map((part, index) => (index === position + 1 ? `${part}\n\n${added}\n` : `${part}\n`))
    .join('\n')

const POSITIONS = [-1, ...Object.keys(PUBLIC_SECTIONS).keys()]

const parse = (content: string, publishFreeText: boolean): PlanMetadata => {
  const plan = parsePlan(
    { repository: 'acme/garden', path: 'plans/001_shed.md', name: '001_shed.md', content },
    { publishFreeText }
  )
  expect(checkPlan(plan)).toEqual([])
  return plan
}

/** Everything that must not depend on the setting. */
const getPublicFields = (plan: PlanMetadata): Partial<PlanMetadata> => ({
  ...plan,
  objective: '',
  objectiveExcerpt: '',
  currentState: '',
  notes: '',
  freeTextWithheld: true,
  validationIssues: [],
})

const expectWithheld = (content: string): { withheld: PlanMetadata; complete: PlanMetadata } => {
  const withheld = parse(content, false)
  const complete = parse(content, true)

  expect(JSON.stringify(withheld), content).not.toContain(MARKER)
  expect(getPublicFields(withheld), content).toEqual({ ...withheld, validationIssues: [] })
  expect(getPublicFields(withheld), content).toEqual(getPublicFields(complete))
  return { withheld, complete }
}

describe('free text of plans', () => {
  it('leaves code blocks, comments, changes and phases as they are', () => {
    const { withheld } = expectWithheld(createPlan())

    expect(withheld.proposedChanges).toEqual([
      {
        heading: 'Shed',
        what: 'Paint it\n\n```md\n## Notes\nText of a template\n```',
        why: 'Red is easier to find',
        how: '',
      },
      { heading: 'Show goals on the fence', what: 'Add a sign', why: '', how: '' },
    ])
    expect(withheld.implementationSteps.map(({ name, steps }) => [name, steps.length])).toEqual([
      ['Prepare', 2],
      ['Collect notes', 1],
    ])
    expect(withheld.completionPercentage).toBe(40)
    expect(withheld.testingStrategy).toBe(PUBLIC_SECTIONS['Testing Strategy'])
    expect(withheld.rollout).toMatch(/^Invite the neighbours\.\n---[^#]*Serve cake\.$/u)
    expect(withheld.validationIssues).toEqual([])
  })

  it.each(Object.keys(STYLES))('is found below every heading: %s', (style) => {
    const base = getPublicFields(parse(createPlan(), false))

    for (const name of NAMES) {
      for (const position of POSITIONS) {
        const content = createPlan(`${STYLES[style]?.(name)}\n${FREE_TEXT}`, position)
        const { withheld, complete } = expectWithheld(content)

        expect(getPublicFields(withheld), content).toEqual(base)
        // The text above the first section never appears.
        if (position >= 0) {
          expect(
            [complete.objective, complete.currentState, complete.notes].join('\n'),
            content
          ).toContain(`${MARKER} five`)
        }
        expectWithheld(content.replaceAll('\n', '\r\n'))
      }
    }
  })

  it.each(Object.keys(UNCLOSED))('is found although something is not closed: %s', (kind) => {
    for (const name of [...NAMES, 'Background']) {
      for (const style of ['level 2', ...(name === 'Background' ? [] : Object.keys(STYLES))]) {
        for (const position of POSITIONS) {
          const heading = STYLES[style]?.(name) ?? ''
          expectWithheld(createPlan(UNCLOSED[kind]?.(heading), position))
        }
      }
    }
  })

  it.each(['# Background', '## Background', 'Background\n---', 'Background\n==='])(
    'is assumed below an unknown heading of the first two levels: %j',
    (heading) => {
      const base = getPublicFields(parse(createPlan(), false))

      for (const position of POSITIONS.slice(1)) {
        const content = createPlan(`${heading}\n${FREE_TEXT}`, position)
        const { withheld, complete } = expectWithheld(content)

        expect(getPublicFields(withheld), content).toEqual(base)
        expect(withheld.validationIssues).toEqual([
          'Sections not shown because of an unknown heading: 1',
        ])
        expect(complete.validationIssues.join()).toContain('unknown heading: Background')
      }
    }
  )

  it('ends at the next heading of the same level', () => {
    const { withheld } = expectWithheld(
      `# Shed\n## Rollout\nA\n### Notes\n${MARKER}\n#### ${MARKER}\n${MARKER}\n### Rollback\nB`
    )

    expect(withheld.rollout).toBe('A\n### Rollback\nB')
    expect(withheld.validationIssues).toContain('Free text not shown within other sections: 1')
  })

  it('does not end at a heading that may be part of it', () => {
    for (const heading of ['> ## Rollout', '- ## Rollout', 'a\nRollout\n---', '**Rollout**']) {
      expectWithheld(`# Shed\n## Notes\n${heading}\n${MARKER}`)
    }
  })
})
