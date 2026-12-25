import fs from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { parsePlan, type PlanFile } from '../../../src/utils/parsers/planParser'
import { checkPlan } from '../../../src/utils/validators/plan'

const createFile = (
  content: string,
  name = '001_shed.md',
  overrides: Partial<PlanFile> = {}
): PlanFile => ({
  repository: 'acme/garden',
  path: `implementation-plans/${name}`,
  name,
  content,
  ...overrides,
})

const parse = (...args: Parameters<typeof createFile>) =>
  parsePlan(createFile(...args), { publishFreeText: true })

describe('parsePlan', () => {
  it('reads TEMPLATE.md completely', () => {
    const template = fs.readFileSync(path.resolve(__dirname, '../../../../TEMPLATE.md'), 'utf8')
    const plan = parse(template)

    expect(checkPlan(plan)).toEqual([])
    expect(plan.title).toBe('[Short Title]')
    expect(plan.implementationSteps.map(({ name, steps }) => [name, steps.length])).toEqual([
      ['[Name]', 2],
      ['[Name]', 2],
    ])
    expect(plan.proposedChanges.map(({ what, why, how }) => [what, why, how])).toEqual([
      ['Describe the change', 'Reason this change is needed', 'Brief technical approach'],
      ['', '', expect.any(String)],
    ])
    expect(plan.successCriteria).toHaveLength(3)
    expect(plan.completionPercentage).toBe(0)
    for (const section of [plan.objective, plan.currentState, plan.rollout, plan.notes]) {
      expect(section).not.toBe('')
      expect(section).not.toMatch(/---$/u)
    }
    // Several values to choose from are no value.
    expect(plan.validationIssues).toEqual([
      'Invalid or missing Type frontmatter',
      'Invalid or missing Priority frontmatter',
      'Text outside of the list in Implementation Steps is not shown',
    ])
  })

  it.each([
    ['001_shed.md', 1],
    ['42-implementation-plan-shed.md', 42],
    ['1000_shed.md', 1000],
    ['12-a_123_b.md', 12],
    ['shed_001_.md', 0],
    ['000_shed.md', 0],
    ['99999999999999999999_shed.md', 0],
  ])('reads the number from the start of the file name %s', (name, number) => {
    const plan = parse('# Shed', name)

    expect(plan.number).toBe(number)
    expect(plan.validationIssues.includes('File name does not start with a plan number')).toBe(
      number === 0
    )
  })

  it.each([
    ['# Implementation Plan: Paint `shed`', 'Paint `shed`'],
    ['# Intro\n# implementation plan: Paint', 'Paint'],
    ['# 7 — Paint', 'Paint'],
    ['# 7 colours', '7 colours'],
    ['# 8 — Paint', '8 — Paint'],
    ['# 7.1 Paint', '7.1 Paint'],
    ['#  \n# Paint', 'Paint'],
    ['```\n# Fake\n```\n# Paint', 'Paint'],
  ])('finds the title in %j', (content, title) => {
    expect(parse(content, '7-shed.md').title).toBe(title)
  })

  it('falls back to the file name and reports a missing title', () => {
    const plan = parse('No heading', '7-paint_the_shed.md')

    expect(plan.title).toBe('7-paint_the_shed')
    expect(plan.validationIssues).toContain('Title not recognized')
  })

  it('knows no progress if a plan has no checkboxes', () => {
    const plan = parse('## Implementation Steps\n1. Paint\n\n## Success Criteria\n- Looks nice')

    expect(plan.completionPercentage).toBeNull()
    expect(plan.implementationSteps[0]?.steps).toEqual([{ text: 'Paint', completed: null }])
    expect(plan.validationIssues).toContain('No checkboxes recognized in Implementation Steps')
  })

  it('counts steps and criteria for the progress', () => {
    const steps = '1. **Paint**\n   - [x] Buy paint\n   - [ ] Paint'
    const plan = parse(`## Implementation Steps\n${steps}\n## Success Criteria\n- [x] Red`)

    expect(plan.completionPercentage).toBe(67)
  })

  it('reports content that will not be shown', () => {
    const { validationIssues } = parse(
      '## Proposed Changes\nIntro\n### Shed\n- **What:** Paint\n## Open Questions\nWhich red?'
    )

    expect(validationIssues).toContain('Section not shown, unknown heading: Open Questions')
    expect(validationIssues).toContain(
      'Text above the first change in Proposed Changes is not shown'
    )
  })

  it.each([
    ['a paragraph after the list', '- [ ] a\n\nOnly after the merge.', true],
    ['a phase without a list', '### Phase 1: A\n- [ ] a\n### Phase 2: B\nRun it all.', true],
    ['a list with nested text', '- [ ] a\n  more\n\n  text\n\n---\n\n**B**\n- [ ] b', false],
    ['a list in a tag', '<details>\n\n- [ ] a\n\n</details>', false],
  ])('reports text next to lists: %s', (_name, text, isReported) => {
    for (const section of ['Implementation Steps', 'Success Criteria']) {
      const issue = `Text outside of the list in ${section} is not shown`
      expect(parse(`## ${section}\n${text}`).validationIssues.includes(issue)).toBe(isReported)
    }
  })

  it('ignores steps and sections in comments', () => {
    const plan = parse(
      '## Implementation Steps\n- [x] Paint\n<!--\n- [ ] Dry\n## Notes\nOld\n-->\n- [x] Look'
    )

    expect(plan.implementationSteps[0]?.steps.map((step) => step.text)).toEqual(['Paint', 'Look'])
    expect(plan.completionPercentage).toBe(100)
    expect(plan.notes).toBe('')
  })

  it('takes over dates and link, but drops invalid ones', () => {
    const file = {
      htmlUrl: 'https://github.com/acme/garden/blob/main/implementation-plans/001_shed.md',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-02T00:00:00Z',
    }
    expect(parse('', undefined, file)).toMatchObject({
      sourceUrl: file.htmlUrl,
      createdAt: file.createdAt,
      updatedAt: file.updatedAt,
    })

    const plan = parse('', undefined, {
      htmlUrl: 'javascript:void 0',
      createdAt: 'yesterday',
      updatedAt: '2026-13-01T00:00:00Z',
    })
    for (const field of ['sourceUrl', 'createdAt', 'updatedAt']) {
      expect(plan).not.toHaveProperty(field)
    }
    expect(plan.validationIssues.slice(-3)).toEqual([
      'Link to the source file is not a valid http(s) URL',
      'Creation date is not an ISO 8601 timestamp',
      'Update date is not an ISO 8601 timestamp',
    ])
    expect(checkPlan(plan)).toEqual([])
    expect(parse('').validationIssues.join()).not.toMatch(/date|Link/u)
  })
})

describe('parsePlan without free text', () => {
  const PUBLIC_SECTIONS =
    '## Proposed Changes\n### Shed\n- **What:** Paint the shed\n\n## Rollout\nInvite everyone.'
  const FREE_TEXT = 'A sentence of free text.'

  const parseWithheld = (content: string) => {
    const plan = parsePlan(createFile(content))
    expect(checkPlan(plan)).toEqual([])
    expect(plan.freeTextWithheld).toBe(true)
    return plan
  }

  it.each([
    ['objective', `# Shed\n## Problem / Objective\n${FREE_TEXT}\n${PUBLIC_SECTIONS}`],
    ['another spelling', `# Shed\n## 1. goal:\n${FREE_TEXT}\n${PUBLIC_SECTIONS}`],
    ['current state', `# Shed\n## Current State\n${FREE_TEXT}\n${PUBLIC_SECTIONS}`],
    ['notes at the end', `# Shed\n${PUBLIC_SECTIONS}\n## Notes\n${FREE_TEXT}`],
    ['repeated notes', `# Shed\n## Notes\n${PUBLIC_SECTIONS}\n## Notes\n${FREE_TEXT}`],
    ['Windows line endings', `# Shed\r\n## Notes\r\n${FREE_TEXT}\r\n${PUBLIC_SECTIONS}`],
    ['sub-headings', `# Shed\n${PUBLIC_SECTIONS}\n## Notes\n### Shed\n- **How:** ${FREE_TEXT}`],
    ['heading of the first level', `# Shed\n${PUBLIC_SECTIONS}\n# Notes\n${FREE_TEXT}`],
    ['heading after a comment', `# Shed\n${PUBLIC_SECTIONS}\n<!-- x --> ## Notes\n${FREE_TEXT}`],
    ['unclosed comment', `# Shed\n${PUBLIC_SECTIONS}\n<!-- x\n## Notes\na --> b\n${FREE_TEXT}`],
    ['unclosed code', `# Shed\n${PUBLIC_SECTIONS}\n\`\`\`\n## Notes\n\`\`\`\n${FREE_TEXT}\n\`\`\``],
    ['text above the sections', `# Shed\n${FREE_TEXT}\n${PUBLIC_SECTIONS}`],
    ['unknown section', `# Shed\n${PUBLIC_SECTIONS}\n## Background\n${FREE_TEXT}`],
    ['heading of an unknown section', `# Shed\n${PUBLIC_SECTIONS}\n## ${FREE_TEXT}\nText`],
  ])('leaves no trace: %s', (_name, content) => {
    const plan = parseWithheld(content)

    expect(JSON.stringify(plan)).not.toContain(FREE_TEXT)
    expect(plan.title).toBe('Shed')
    expect(plan.proposedChanges[0]?.what).toBe('Paint the shed')
    expect(plan.rollout).toContain('Invite everyone.')
  })

  it('does not take the title from withheld or unknown sections', () => {
    for (const heading of ['Notes', 'Background']) {
      const plan = parseWithheld(
        `${PUBLIC_SECTIONS}\n## ${heading}\n# Implementation Plan: ${FREE_TEXT}`
      )

      expect(plan.title).toBe('001_shed')
      expect(plan.validationIssues).toContain('Title not recognized')
    }
  })

  it('reports nothing about withheld sections and counts unknown ones', () => {
    const { validationIssues, withheldIssues } = parseWithheld(
      `# Shed\n${PUBLIC_SECTIONS}\n## Background\nText\n## Ideas\nText`
    )

    const issues = [...validationIssues, ...withheldIssues].join()
    expect(issues).not.toMatch(/Objective|Current State|Notes|Background|Ideas/u)
    // Only for the run summary. The site shows the others.
    expect(withheldIssues).toEqual(['Sections not shown because of an unknown heading: 2'])
    expect(validationIssues.join()).not.toContain('unknown heading')
  })
})
