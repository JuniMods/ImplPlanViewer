import { readHeadings, type Heading } from './headings.ts'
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

/** Sections of plain prose. They are published only on request. */
export const FREE_TEXT_SECTIONS = ['objective', 'currentState', 'notes'] as const

type FreeTextSection = (typeof FREE_TEXT_SECTIONS)[number]

// In doubt text is withheld, so additions like "Additional Notes" or "Goals of the change" count.
const FREE_TEXT_WORDS: Record<FreeTextSection, RegExp> = {
  currentState: /\bcurrent states?\b/u,
  objective: /\b(?:problem|objective|goal)s?\b/u,
  notes: /\b(?:foot|side)?notes?\b/u,
}
const PHASE_PATTERN = /^phase \d/u
// With `---` below, more likely the end of a paragraph and a separator than a heading
const SENTENCE_PATTERN = /[.,:;!?]$/u
const CHANGE_FIELD_PATTERN = /^(?:[-*+]\s+)?\*\*\s*(?:what|why|how)\b/iu

/** `## 7. Success criteria:` and `## Success Criteria ✅` name the same section. */
const normalizeHeading = (heading: string): string =>
  heading
    .toLowerCase()
    .replace(/<[^<>]*>|\p{Cf}/gu, '')
    .replace(/[^a-z0-9]+/gu, ' ')
    .trim()
    .replace(/^\d+ /u, '')

/** `null` collects nothing: the text belongs to an unknown section. */
type Target = SectionName | 'introduction' | null

interface HeadingMeaning {
  /** The section with exactly this name. */
  section: SectionName | undefined
  /** The free text that the heading announces, also with other words around the name. */
  freeText: FreeTextSection | undefined
}

/** `parent` is the section around the heading. */
const identify = (heading: Heading, parent: Target): HeadingMeaning => {
  const name = normalizeHeading(heading.text)
  const section = SECTION_BY_HEADING.get(name)
  const freeText = FREE_TEXT_SECTIONS.find((entry) =>
    section === undefined ? FREE_TEXT_WORDS[entry].test(name) : entry === section
  )

  // "### 2. Show goals" is a change if What, Why or How follow, and "### Phase 2: Notes" a phase.
  const isStructure =
    section === undefined &&
    heading.kind !== 'swallowed' &&
    heading.level > 2 &&
    ((parent === 'implementationSteps' && PHASE_PATTERN.test(name)) ||
      (parent === 'proposedChanges' && CHANGE_FIELD_PATTERN.test(heading.nextText)))
  return { section, freeText: isStructure ? undefined : freeText }
}

interface State {
  /** The section of the first or second level */
  parent: Target
  parentLevel: number
  /** Free text of a lower level within that section */
  nested: { target: FreeTextSection; level: number } | null
  hasSections: boolean
}

const isWithheld = (target: Target): boolean =>
  target === null || FREE_TEXT_SECTIONS.some((name) => name === target)

export interface SectionParseResult {
  /** Text above the first section. */
  introduction: string
  /** Headings of the first level above the first section. */
  titles: string[]
  sections: ParsedSections
  /** Headings whose content is not part of the plan data. */
  unknownHeadings: string[]
  /** How many pieces of free text were found within other sections. */
  nestedFreeTextCount: number
}

/**
 * Assigns every line to one section. The result does not depend on whether free text is published:
 * leaving out the free text sections afterwards changes nothing else. In doubt a line is free text.
 */
export const parseSections = (content: string): SectionParseResult => {
  const lines = toLines(content)
  const headings = readHeadings(lines)
  const introduction: string[] = []
  const texts = Object.fromEntries(SECTION_NAMES.map((name) => [name, [] as string[]])) as Record<
    SectionName,
    string[]
  >
  const titles: string[] = []
  const unknownHeadings: string[] = []
  let nestedFreeTextCount = 0
  const state: State = { parent: 'introduction', parentLevel: 0, nested: null, hasSections: false }

  const push = (target: Target, text: string): void => {
    if (target !== null) {
      ;(target === 'introduction' ? introduction : texts[target]).push(text)
    }
  }
  const startSection = (target: Target, level: number): void => {
    Object.assign(state, { parent: target, parentLevel: level, nested: null, hasSections: true })
    // A repeated heading continues its section instead of replacing it.
    push(target, '')
  }

  /** Returns whether the heading only marks a section and is no content itself. */
  const applyHeading = (heading: Heading): boolean => {
    const { level, text, kind, isUnderlined } = heading
    const { parent, parentLevel, nested, hasSections } = state
    const { section, freeText } = identify(heading, parent)
    const isMarkdown = kind === 'markdown'

    const isInWithheld = isWithheld(nested?.target ?? parent)

    // The first one is the title in any case. Below it, sections may also use the first level.
    if (
      level === 1 &&
      isMarkdown &&
      !hasSections &&
      (titles.length === 0 || section === undefined)
    ) {
      titles.push(text)
      state.nested = null
      return false
    }

    if (freeText !== undefined) {
      if (isInWithheld && level > (nested?.level ?? parentLevel)) {
        return false
      }

      nestedFreeTextCount += !isInWithheld && (level > 2 || !isMarkdown) ? 1 : 0
      if (level > 2) {
        state.nested = { target: freeText, level }
        push(freeText, '')
      } else {
        startSection(freeText, level)
      }
      return section !== undefined
    }

    if (level > 2) {
      if (isMarkdown && nested !== null && level <= nested.level) {
        state.nested = null
      }
      return false
    }

    if (section !== undefined) {
      if (isMarkdown) {
        startSection(section, level)
      }
      return isMarkdown
    }

    // Less clear headings only matter where text would be published otherwise.
    const isLikely = isUnderlined
      ? isMarkdown && hasSections && !SENTENCE_PATTERN.test(text)
      : kind === 'swallowed' && level === 2
    const isUnknownSection = (isMarkdown && !isUnderlined) || (isLikely && !isInWithheld)
    if (isUnknownSection) {
      unknownHeadings.push(text)
      startSection(null, level)
    }
    return isUnknownSection
  }

  let index = 0
  while (index < lines.length) {
    const heading = headings.get(index)
    const isMarker = heading !== undefined && applyHeading(heading)
    const end = index + (heading?.lineCount ?? 1)
    for (; index < end; index += 1) {
      if (!isMarker) {
        push(state.nested?.target ?? state.parent, lines[index]?.text ?? '')
      }
    }
  }

  return {
    introduction: introduction.join('\n'),
    titles,
    sections: Object.fromEntries(
      SECTION_NAMES.map((name) => [name, joinBlock(texts[name])])
    ) as ParsedSections,
    unknownHeadings,
    nestedFreeTextCount,
  }
}
