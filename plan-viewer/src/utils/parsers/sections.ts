import { joinBlock, matchHeading, splitLines, toLines } from './markdownText.ts'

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

/** Sections of plain prose. They are published only on request. */
export const FREE_TEXT_SECTIONS: readonly SectionName[] = ['objective', 'currentState', 'notes']

/** `## 7. Success criteria:` and `## Success Criteria ✅` name the same section. */
const normalizeHeading = (heading: string): string =>
  heading
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, ' ')
    .trim()
    .replace(/^\d+ /u, '')

const findSection = (heading: string): SectionName | undefined =>
  SECTION_BY_HEADING.get(normalizeHeading(heading))

const isFreeText = (heading: string | undefined): boolean => {
  const name = heading === undefined ? undefined : findSection(heading)
  return name !== undefined && FREE_TEXT_SECTIONS.includes(name)
}

export interface FreeTextRemovalResult {
  /** The plan with nothing but its introduction and the known sections that are no free text. */
  content: string
  /** Sections that are also left out, because nobody knows whether they are free text. */
  unknownSectionCount: number
}

/**
 * Runs before anything else reads the plan, so that no title, excerpt or message can contain the
 * text. In doubt a line is left out: the heading of a free text also counts as `# Notes`, in a
 * comment, or in a code block that an earlier section forgot to close.
 */
export const removeFreeText = (content: string): FreeTextRemovalResult => {
  const rawLines = splitLines(content)
  const publicLines: string[] = []
  let unknownSectionCount = 0
  let hasSections = false
  let isPublic = true

  toLines(content).forEach(({ text, inCode }, index) => {
    const rawText = rawLines[index] ?? ''
    const heading = inCode ? undefined : matchHeading(text, 2)
    // Above the first section `# Notes` is the title of the plan, and in code it is a comment.
    const topHeading = hasSections && !inCode ? matchHeading(rawText, 1) : undefined

    if ([heading, matchHeading(rawText, 2), topHeading].some(isFreeText)) {
      hasSections = true
      isPublic = false
    } else if (heading !== undefined) {
      hasSections = true
      isPublic = findSection(heading) !== undefined
      unknownSectionCount += isPublic ? 0 : 1
    }

    if (isPublic) {
      publicLines.push(text)
    }
  })

  return { content: publicLines.join('\n'), unknownSectionCount }
}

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
    const heading = inCode ? undefined : matchHeading(text, 2)

    if (heading === undefined) {
      current?.push(text)
      continue
    }

    const name = findSection(heading)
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
