import { joinBlock, toLines } from './markdownText.ts'

const SECTION_ALIASES = {
  objective: ['problem objective', 'problem goal', 'problem', 'objective', 'goal'],
  currentState: ['current state'],
  proposedChanges: ['proposed changes', 'approach'],
  implementationSteps: ['implementation steps'],
  testingStrategy: ['testing strategy', 'testing', 'test plan'],
  rollout: ['rollout', 'rollout plan'],
  successCriteria: ['success criteria', 'acceptance criteria'],
  notes: ['notes'],
} as const

export type SectionName = keyof typeof SECTION_ALIASES

export type ParsedSections = Record<SectionName, string>

const SECTION_NAMES = Object.keys(SECTION_ALIASES) as SectionName[]
const SECTION_BY_HEADING = new Map<string, SectionName>(
  SECTION_NAMES.flatMap((name) => SECTION_ALIASES[name].map((alias) => [alias, name] as const))
)

const HEADING_PATTERN = /^ {0,3}##(?!#)\s*(.+?)\s*$/u

/** `## 7. Success criteria:` and `## Success Criteria ✅` name the same section. */
const normalizeHeading = (heading: string): string =>
  heading
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, ' ')
    .trim()
    .replace(/^\d+ /u, '')

export interface SectionParseResult {
  sections: ParsedSections
  /** Headings whose content is not part of the plan data. */
  unknownHeadings: string[]
}

export const parseSections = (content: string): SectionParseResult => {
  const lines = Object.fromEntries(SECTION_NAMES.map((name) => [name, [] as string[]])) as Record<
    SectionName,
    string[]
  >
  const unknownHeadings: string[] = []
  let current: string[] | null = null

  for (const { text, inCode } of toLines(content)) {
    const heading = inCode ? undefined : text.match(HEADING_PATTERN)?.[1]

    if (heading === undefined) {
      current?.push(text)
      continue
    }

    const name = SECTION_BY_HEADING.get(normalizeHeading(heading))
    if (name === undefined) {
      unknownHeadings.push(heading)
      current = null
    } else {
      // A repeated heading continues its section instead of replacing it.
      current = lines[name]
      current.push('')
    }
  }

  return {
    sections: Object.fromEntries(
      SECTION_NAMES.map((name) => [name, joinBlock(lines[name])])
    ) as ParsedSections,
    unknownHeadings,
  }
}
