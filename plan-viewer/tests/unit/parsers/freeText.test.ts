import { describe, expect, it } from 'vitest'

import { parsePlan, type ParsedPlan } from '../../../src/utils/parsers/planParser'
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

// The names of the sections, which count everywhere
const SECTION_NAMES = ['Notes', 'Current State', 'Problem / Objective', 'Goals']
const NAMES = [
  ...SECTION_NAMES,
  'Note',
  'Additional Notes',
  'Further notes',
  'Notes (for later)',
  'Current state (before the change)',
  'Problem Statement',
]

type Style = (name: string) => string

const SECTION_STYLES: Record<string, Style> = {
  'level 1': (name) => `# ${name}`,
  'level 2': (name) => `## ${name}`,
  'no space': (name) => `##${name}`,
  'underlined with dashes': (name) => `${name}\n-----`,
  'underlined with equal signs': (name) => `${name}\n=====`,
}
const NESTED_STYLES: Record<string, Style> = {
  'level 3': (name) => `### ${name}`,
  'level 4': (name) => `#### ${name}`,
  'level 6': (name) => `###### ${name}`,
  'too many hashes': (name) => `####### ${name}`,
  'numbers, emoji and closing hashes': (name) => `### 7.1 ${name} 📝 ###`,
  'other markup': (name) => `### <a id="x"></a>**${name}**:`,
}
// No headings, so the whole line must be the name of a section.
const LABEL_STYLES: Record<string, Style> = {
  'bold line': (name) => `**${name}**`,
  'bold line with colon': (name) => `__${name}:__`,
  quote: (name) => `> ${name}`,
  'heading in a quote': (name) => `> ## ${name}`,
  'bold line in a quote': (name) => `> **${name}:**`,
  'underlined quote': (name) => `> ${name}\n> ---`,
}
const HEADING_STYLES = { ...SECTION_STYLES, ...NESTED_STYLES }
const HEADINGS = [
  ...Object.entries(HEADING_STYLES).map(([style, write]) => ({ style, write, names: NAMES })),
  ...Object.entries(LABEL_STYLES).map(([style, write]) => ({
    style,
    write,
    names: SECTION_NAMES,
  })),
]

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

/** Only the checkboxes of these sections count towards the progress. */
const hasCountedCheckboxes = (position: number): boolean =>
  ['Implementation Steps', 'Success Criteria'].includes(
    Object.keys(PUBLIC_SECTIONS)[position] ?? ''
  )

const parse = (content: string, publishFreeText: boolean): ParsedPlan => {
  const plan = parsePlan(
    { repository: 'acme/garden', path: 'plans/001_shed.md', name: '001_shed.md', content },
    { publishFreeText }
  )
  expect(checkPlan(plan)).toEqual([])
  return plan
}

/** Everything that must not depend on the setting. */
const getPublicFields = (plan: ParsedPlan): Partial<ParsedPlan> => ({
  ...plan,
  objective: '',
  objectiveExcerpt: '',
  currentState: '',
  notes: '',
  freeTextWithheld: true,
  validationIssues: [],
  withheldIssues: [],
})

const PROGRESS_ISSUE =
  'Progress unknown, checkboxes or changes follow a heading for free text or an unknown one'

const WITHHELD_ISSUES = /free text|progress|unknown heading/iu

const expectWithheld = (content: string): { withheld: ParsedPlan; complete: ParsedPlan } => {
  const withheld = parse(content, false)
  const complete = parse(content, true)

  expect(JSON.stringify(withheld), content).not.toContain(MARKER)
  expect(getPublicFields(withheld), content).toEqual({
    ...withheld,
    validationIssues: [],
    withheldIssues: [],
  })
  expect(getPublicFields(withheld), content).toEqual(getPublicFields(complete))
  // The site shows these, so they must not depend on what is withheld.
  expect(withheld.validationIssues.join(), content).not.toMatch(WITHHELD_ISSUES)
  expect(complete.withheldIssues, content).toEqual([])
  const hasProgressIssue = withheld.withheldIssues.includes(PROGRESS_ISSUE)
  expect(complete.validationIssues.includes(PROGRESS_ISSUE), content).toBe(hasProgressIssue)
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
    expect([...withheld.validationIssues, ...withheld.withheldIssues]).toEqual([])
  })

  it.each(HEADINGS)('is found below every heading: $style', ({ style, write, names }) => {
    const base = getPublicFields(parse(createPlan(), false))

    for (const name of names) {
      for (const position of POSITIONS) {
        const content = createPlan(`${write(name)}\n${FREE_TEXT}`, position)
        const { withheld, complete } = expectWithheld(content)

        // The free text contains a checkbox, which may belong to the section around it.
        const isUnknown = hasCountedCheckboxes(position) && !(style in SECTION_STYLES)
        expect(getPublicFields(withheld), content).toEqual({
          ...base,
          completionPercentage: isUnknown ? null : 40,
        })
        expect(withheld.withheldIssues.includes(PROGRESS_ISSUE), content).toBe(isUnknown)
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
    const headings = [
      '## Background',
      ...HEADINGS.flatMap(({ write, names }) => names.map((name) => write(name))),
    ]
    for (const heading of headings) {
      for (const position of POSITIONS) {
        expectWithheld(createPlan(UNCLOSED[kind]?.(heading), position))
      }
    }
  })

  it.each([
    '# Background',
    '## Background',
    '## Release notes',
    'Background\n---',
    'Background\n===',
    'Notes\nand more\n---',
  ])('is assumed below an unknown heading of the first two levels: %j', (heading) => {
    const base = getPublicFields(parse(createPlan(), false))

    for (const position of POSITIONS.slice(1)) {
      const content = createPlan(`${heading}\n${FREE_TEXT}`, position)
      const { withheld, complete } = expectWithheld(content)
      // A line below may also be meant as a separator within the section.
      const isUnknown = heading.includes('\n') && hasCountedCheckboxes(position)

      expect(getPublicFields(withheld), content).toEqual({
        ...base,
        completionPercentage: isUnknown ? null : 40,
      })
      expect(withheld.withheldIssues).toEqual([
        'Sections not shown because of an unknown heading: 1',
        ...(isUnknown ? [PROGRESS_ISSUE] : []),
      ])
      expect(complete.validationIssues.join()).toContain('Section not shown, unknown heading: ')
    }
  })

  it('ends at the next heading of the same level', () => {
    const { withheld } = expectWithheld(
      `# Shed\n## Rollout\nA\n### Notes\n${MARKER}\n#### ${MARKER}\n${MARKER}\n### Rollback\nB`
    )

    expect(withheld.rollout).toBe('A\n### Rollback\nB')
    expect(withheld.withheldIssues).toContain('Free text not shown within other sections: 1')
  })

  it('does not end at a heading that may be part of it', () => {
    for (const heading of ['> ## Rollout', '- ## Rollout', 'a\nRollout\n---', '**Rollout**']) {
      expectWithheld(`# Shed\n## Notes\n${heading}\n${MARKER}`)
    }
  })

  it('continues with the section after a sub-section of free text', () => {
    const steps = `### Phase 1: A\n- [x] a\n### Notes\n${MARKER}\n### Phase 2: B\n- [ ] b\n- [ ] c`
    const { withheld } = expectWithheld(`# Shed\n## Implementation Steps\n${steps}`)

    expect(withheld.implementationSteps.map(({ name }) => name)).toEqual(['A', 'B'])
    expect(withheld.completionPercentage).toBe(33)
    expect(withheld.withheldIssues).not.toContain(PROGRESS_ISSUE)
  })

  it.each([
    ['a checkbox', 'Implementation Steps', '**Notes**\n- [ ] Xylophone'],
    ['a phase', 'Implementation Steps', '> **Notes**\n\n2. **Phase 2: B**\n   - [ ] Xylophone'],
    ['a criterion', 'Success Criteria', '**Notes:**\n- [ ] Xylophone'],
    ['a field of a change', 'Proposed Changes', '### 1. A\n**Problem**\n- **Why:** Xylophone'],
    ['a change', 'Proposed Changes', '### 2. Goals\nText\n- **What:** Xylophone'],
    ['code without an end', 'Testing', '```\na\n\n## Notes\n- [ ] Xylophone\n```js\nb\n```'],
  ])('makes the progress unknown if it contains %s', (_name, section, text) => {
    const { withheld, complete } = expectWithheld(
      `# Shed\n## Implementation Steps\n- [x] a\n## ${section}\n${text}\n## Success Criteria\n- [x] b`
    )

    expect(withheld.completionPercentage).toBeNull()
    expect(withheld.withheldIssues).toContain(PROGRESS_ISSUE)
    expect(complete.validationIssues).toContain(PROGRESS_ISSUE)
  })

  it('does not care about examples of checkboxes', () => {
    const { withheld } = expectWithheld(
      `# Shed\n## Success Criteria\n- [x] a\n### Notes\n\`\`\`md\n- [ ] ${MARKER}\n\`\`\``
    )

    expect(withheld.completionPercentage).toBe(100)
  })
})

/** Reads one section, which must be complete in both settings. */
const parsePublic = (section: string, text: string): ParsedPlan => {
  const { withheld, complete } = expectWithheld(`# Shed\n## ${section}\n${text}`)
  const issues = [
    ...withheld.validationIssues,
    ...withheld.withheldIssues,
    ...complete.validationIssues,
  ].join()

  expect(issues).not.toMatch(/Free text|Progress|unknown heading/u)
  expect([complete.objective, complete.currentState, complete.notes]).toEqual(['', '', ''])
  return withheld
}

describe('content that only sounds like free text', () => {
  it.each([
    [
      'bold phases',
      '**Create base**\n- [x] a\n\n**Add mob goals**\n- [ ] b\n\n**Release**\n- [ ] c',
      ['Create base', 'Add mob goals', 'Release'],
      33,
    ],
    [
      'a remark in a quote',
      '1. **Phase 1: A**\n   - [x] a\n\n> **Note**\n> Be careful.\n\n2. **Phase 2: B**\n   - [ ] b\n   - [ ] c',
      ['A', 'B'],
      33,
    ],
    [
      'a phase between others',
      '### Build\n- [x] a\n### Add release notes\n- [ ] b\n- [ ] c\n### Ship\n- [ ] d',
      ['Build', 'Add release notes', 'Ship'],
      25,
    ],
    [
      'phases with a number',
      '### Phase 1: Fix the current state handling\n- [x] a\n### Phase 2: Notes\n- [ ] b',
      ['Fix the current state handling', 'Notes'],
      50,
    ],
  ])('stays in the steps: %s', (_name, text, names, percentage) => {
    const plan = parsePublic('Implementation Steps', text)

    expect(plan.implementationSteps.map(({ name }) => name)).toEqual(names)
    expect(plan.completionPercentage).toBe(percentage)
  })

  it.each(['**Note:**', '> **Note**', '**Release notes**', '> Notes on the costs'])(
    'stays in the criteria: %s',
    (line) => {
      const plan = parsePublic('Success Criteria', `- [x] a\n\n${line}\n\n- [ ] b`)

      expect(plan.successCriteria).toHaveLength(2)
      expect(plan.completionPercentage).toBe(50)
    }
  )

  it('stays in the changes', () => {
    const { proposedChanges } = parsePublic(
      'Proposed Changes',
      `### 1. Shed
- **What:** Paint it

**Problem today**

- **Why:** Red
- **How:** Brush

### 2. Fix the race problem
A sentence.
- **What:** Wait

### 3. Release notes
Write them.`
    )

    expect(proposedChanges).toEqual([
      { heading: 'Shed', what: 'Paint it\n\n**Problem today**', why: 'Red', how: 'Brush' },
      { heading: 'Fix the race problem', what: 'Wait', why: '', how: '', details: 'A sentence.' },
      { heading: 'Release notes', what: '', why: '', how: '', details: 'Write them.' },
    ])
  })

  it.each([
    '    # note: needs docker\n    # Notes',
    '```sh\n# Notes\n```',
    '### Background',
    '### Notes on the costs',
    '### Goals of the change',
    '- ### Notes',
    '- **Note:** Look twice.',
    '- **Notes**',
    '**Notes.** Look twice.',
    '<h2>Notes</h2>',
    '<details><summary>Notes</summary>',
    'Notes',
  ])('stays in the text: %j', (text) => {
    const content = `Look at it.\n\n${text}\nTouch it.`

    expect(parsePublic('Testing', content).testingStrategy).toBe(content)
  })
})
