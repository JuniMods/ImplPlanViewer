import type { PlanMetadata } from '../../types'
import { isHttpUrl } from '../formatters/urls.ts'
import { isValid, timestamp } from '../validators/checks.ts'
import { hasUnlistedText, parseChecklist, parsePhases, summarizeChecklist } from './checklist.ts'
import { parseFrontmatter } from './frontmatter.ts'
import { toExcerpt, toPlainText } from './markdownText.ts'
import { parseProposedChanges } from './proposedChanges.ts'
import { parseScopeAreas } from './scopeAreas.ts'
import {
  FREE_TEXT_SECTIONS,
  parseSections,
  type SectionName,
  type SectionParseResult,
} from './sections.ts'

// The pipeline runs this file directly with Node and without installed packages. Therefore this
// folder has no dependencies, and imports of values name the file with its extension.

export interface PlanFile {
  repository: string
  path: string
  name: string
  content: string
  htmlUrl?: string | null
  createdAt?: string | null
  updatedAt?: string | null
}

export interface ParseOptions {
  /** Without it, the plan has no objective, current state and notes. */
  publishFreeText?: boolean
}

const EXCERPT_LENGTH = 200
const DEFAULT_SCOPE = 'general'
const REQUIRED_SECTIONS: Partial<Record<SectionName, string>> = {
  objective: 'Problem / Objective',
  currentState: 'Current State',
  proposedChanges: 'Proposed Changes',
  implementationSteps: 'Implementation Steps',
  testingStrategy: 'Testing Strategy',
  rollout: 'Rollout',
  successCriteria: 'Success Criteria',
}

const CHECKLIST_SECTIONS = [
  ['implementationSteps', 'Implementation Steps'],
  ['successCriteria', 'Success Criteria'],
] as const

/** `001_name.md` and `1-implementation-plan-name.md`. Returns 0 if there is no number. */
const parsePlanNumber = (fileName: string): number => {
  const number = Number(fileName.match(/^(\d+)[-_]/u)?.[1] ?? 0)
  return Number.isSafeInteger(number) ? number : 0
}

const parseTitle = (headings: string[], planNumber: number): string | null => {
  const marked = headings
    .map((heading) => heading.match(/^Implementation Plan:\s*(.+)$/iu)?.[1])
    .find((title) => title !== undefined)
  if (marked !== undefined) {
    return marked
  }

  // "# 7 — Name" repeats the number, which is shown next to the title anyway. "# 7.1 Name" does not.
  const heading = headings[0] ?? ''
  const [, number, title = ''] = heading.match(/^#?(\d+)\s*[.:–—-](?!\d)\s*(.+)$/u) ?? []
  return (planNumber > 0 && Number(number) === planNumber ? title : heading) || null
}

/** Only numbers, because a heading may already say too much. */
const describeWithheld = ({
  unknownHeadings,
  nestedFreeTextCount,
}: SectionParseResult): string[] => [
  ...(unknownHeadings.length > 0
    ? [`Sections not shown because of an unknown heading: ${unknownHeadings.length}`]
    : []),
  ...(nestedFreeTextCount > 0
    ? [`Free text not shown within other sections: ${nestedFreeTextCount}`]
    : []),
]

export interface ParsedPlan extends PlanMetadata {
  /**
   * What only the run summary may say: the site must not tell more about withheld text than that it
   * is not published.
   */
  withheldIssues: string[]
}

export const parsePlan = (
  file: PlanFile,
  { publishFreeText = false }: ParseOptions = {}
): ParsedPlan => {
  const { repository, path, name } = file
  const parsed = parseSections(file.content)
  // The only place that decides about the free text, so nothing else depends on the setting.
  const sections = publishFreeText
    ? parsed.sections
    : { ...parsed.sections, ...Object.fromEntries(FREE_TEXT_SECTIONS.map((name) => [name, ''])) }
  const number = parsePlanNumber(name)
  const title = parseTitle(parsed.titles, number)
  const frontmatter = parseFrontmatter(parsed.introduction)
  const { changes, introduction } = parseProposedChanges(sections.proposedChanges)
  const phases = parsePhases(sections.implementationSteps)
  const steps = phases.flatMap((phase) => phase.steps)
  const successCriteria = parseChecklist(sections.successCriteria)
  // These values come from GitHub. The plan is worth more than one of them, so only drop the value.
  const sourceUrl = isHttpUrl(file.htmlUrl) ? file.htmlUrl : undefined
  const createdAt = isValid(timestamp, file.createdAt) ? file.createdAt : undefined
  const updatedAt = isValid(timestamp, file.updatedAt) ? file.updatedAt : undefined

  const progressIssues = parsed.lacksProgress
    ? ['Progress unknown, checkboxes or changes follow a heading for free text or an unknown one']
    : []
  const withheldIssues = publishFreeText ? [] : [...describeWithheld(parsed), ...progressIssues]
  const validationIssues = [
    ...frontmatter.issues,
    ...(number > 0 ? [] : ['File name does not start with a plan number']),
    ...(title ? [] : ['Title not recognized']),
    ...Object.entries(REQUIRED_SECTIONS)
      .filter(([section]) => !sections[section as SectionName])
      .filter(
        ([section]) => publishFreeText || !FREE_TEXT_SECTIONS.some((name) => name === section)
      )
      .map(([, heading]) => `Section missing or empty: ${heading}`),
    ...(publishFreeText
      ? [
          ...parsed.unknownHeadings.map(
            (heading) => `Section not shown, unknown heading: ${heading}`
          ),
          ...progressIssues,
        ]
      : []),
    ...(introduction ? ['Text above the first change in Proposed Changes is not shown'] : []),
    ...(sections.implementationSteps && summarizeChecklist(steps).total === 0
      ? ['No checkboxes recognized in Implementation Steps']
      : []),
    ...CHECKLIST_SECTIONS.filter(([section]) => hasUnlistedText(sections[section])).map(
      ([, heading]) => `Text outside of the list in ${heading} is not shown`
    ),
    ...(file.htmlUrl && !sourceUrl ? ['Link to the source file is not a valid http(s) URL'] : []),
    ...(file.createdAt && !createdAt ? ['Creation date is not an ISO 8601 timestamp'] : []),
    ...(file.updatedAt && !updatedAt ? ['Update date is not an ISO 8601 timestamp'] : []),
  ]

  return {
    id: `${repository}-${name.replace(/\.md$/iu, '')}`,
    repository,
    number,
    path,
    title: title ?? toPlainText(name.replace(/\.(?:md|markdown)$/iu, '')),
    type: frontmatter.type,
    scope: frontmatter.scope ?? DEFAULT_SCOPE,
    priority: frontmatter.priority,
    completionPercentage: parsed.lacksProgress
      ? null
      : summarizeChecklist([...steps, ...successCriteria]).percentage,
    objective: sections.objective,
    objectiveExcerpt: toExcerpt(sections.objective, EXCERPT_LENGTH),
    currentState: sections.currentState,
    proposedChanges: changes,
    implementationSteps: phases,
    testingStrategy: sections.testingStrategy,
    rollout: sections.rollout,
    successCriteria,
    notes: sections.notes,
    ...(publishFreeText ? {} : { freeTextWithheld: true }),
    // The complete text only serves to count how often it mentions the areas.
    scopeAreas: parseScopeAreas(file.content, frontmatter.scope, changes),
    ...(sourceUrl ? { sourceUrl } : {}),
    ...(createdAt ? { createdAt } : {}),
    ...(updatedAt ? { updatedAt } : {}),
    validationIssues,
    withheldIssues,
  }
}
