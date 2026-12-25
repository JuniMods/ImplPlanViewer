import { isCheckbox } from './checklist.ts'
import { readHeadings, type Heading } from './headings.ts'
import { joinBlock, toLines, type Line } from './markdownText.ts'
import { isChangeField } from './proposedChanges.ts'

const SECTION_ALIASES = {
  objective: [
    'problem objective',
    'problem goal',
    'problem',
    'problems',
    'objective',
    'objectives',
    'goal',
    'goals',
  ],
  currentState: ['current state'],
  proposedChanges: ['proposed changes', 'approach'],
  implementationSteps: ['implementation steps'],
  testingStrategy: ['testing strategy', 'testing', 'test plan'],
  rollout: ['rollout', 'rollout plan'],
  successCriteria: ['success criteria', 'acceptance criteria'],
  notes: ['notes', 'note'],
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

// The only words that a heading for free text may have besides the name of the section, apart from
// brackets at its end. Any other word may as well name a step or a change: "Add release notes".
const ADDITION_PATTERN = /^(?:additional|further|general|more|other) | statement$/gu
// With `---` below, more likely the end of a paragraph and a separator than a heading
const SENTENCE_PATTERN = /[.,:;!?]$/u

/** `## 7. Success criteria:` and `## Success Criteria ✅` name the same section. */
const normalizeHeading = (heading: string): string =>
  heading
    .toLowerCase()
    .replace(/<[^<>]*>|\p{Cf}/gu, '')
    .replace(/[^a-z0-9]+/gu, ' ')
    .trim()
    .replace(/^(?:\d+ )+/u, '')

/** `null` collects nothing: the text belongs to an unknown section. */
type Target = SectionName | 'introduction' | null

const removeAddition = (heading: string): string => {
  const start = heading.indexOf('(')
  const end = heading.lastIndexOf(')')
  const endsWithBrackets = start >= 0 && end > start && !normalizeHeading(heading.slice(end + 1))
  return normalizeHeading(endsWithBrackets ? heading.slice(0, start) : heading).replace(
    ADDITION_PATTERN,
    ''
  )
}

const findFreeText = ({ text, kind }: Heading): FreeTextSection | undefined => {
  const name = kind === 'markdown' ? removeAddition(text) : normalizeHeading(text)
  // `**Note:**` or `> **Note**` is a remark within the text around it.
  const section = kind === 'label' && name === 'note' ? undefined : SECTION_BY_HEADING.get(name)
  return FREE_TEXT_SECTIONS.find((entry) => entry === section)
}

interface State {
  /** The section of the first or second level */
  parent: Target
  parentLevel: number
  /** Free text of a lower level within that section */
  nested: { target: FreeTextSection; level: number } | null
  /** The section that would contain the current text, if its heading did not take it out. */
  takenFrom: Target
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
  /** Whether checkboxes or changes were taken out of their section, so the progress is unknown. */
  lacksProgress: boolean
}

const containsProgress = ({ text, inCode, swallowed }: Line, section: Target): boolean => {
  const content = swallowed ?? (inCode ? '' : text)
  // Other sections do not count towards the progress, unless a code block may hide where they end.
  const countsCheckboxes =
    swallowed !== undefined || section === 'implementationSteps' || section === 'successCriteria'
  return (
    (countsCheckboxes && isCheckbox(content)) ||
    (section === 'proposedChanges' && isChangeField(content))
  )
}

/**
 * Assigns every line to one section. The result does not depend on whether free text is published:
 * leaving out the free text sections afterwards changes nothing else.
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
  let lacksProgress = false
  const state: State = {
    parent: 'introduction',
    parentLevel: 0,
    nested: null,
    takenFrom: null,
    hasSections: false,
  }

  const push = (target: Target, text: string): void => {
    if (target !== null) {
      ;(target === 'introduction' ? introduction : texts[target]).push(text)
    }
  }
  const startSection = (target: Target, level: number, takenFrom: Target = null): void => {
    Object.assign(state, { parent: target, parentLevel: level, nested: null, takenFrom })
    state.hasSections = true
    // A repeated heading continues its section instead of replacing it.
    push(target, '')
  }

  /** Returns whether the heading only marks a section and is no content itself. */
  const applyHeading = (heading: Heading): boolean => {
    const { level, text, kind, isUnderlined, isInDoubt } = heading
    const { parent, parentLevel, nested, hasSections } = state
    const section = SECTION_BY_HEADING.get(normalizeHeading(text))
    const freeText = findFreeText(heading)
    const isInWithheld = isWithheld(nested?.target ?? parent)
    // Nothing above the first section counts, unless its code block hides sections.
    const origin = parent === 'introduction' && !isInDoubt ? null : parent
    const takenFrom = isInWithheld ? state.takenFrom : origin

    if (kind === 'label' && freeText === undefined) {
      return false
    }

    // The first one is the title in any case. Below it, sections may also use the first level.
    if (
      level === 1 &&
      kind === 'markdown' &&
      !isInDoubt &&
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

      const isWithinSection = level > 2 || kind === 'label' || isInDoubt
      nestedFreeTextCount += isWithinSection && !isInWithheld ? 1 : 0
      if (level > 2) {
        Object.assign(state, { nested: { target: freeText, level }, takenFrom })
        push(freeText, '')
      } else {
        startSection(freeText, level, isWithinSection ? takenFrom : null)
      }
      return section !== undefined
    }

    if (level > 2) {
      if (!isInDoubt && nested !== null && level <= nested.level) {
        Object.assign(state, { nested: null, takenFrom: null })
      }
      return false
    }

    if (section !== undefined) {
      if (!isInDoubt) {
        startSection(section, level)
      }
      return !isInDoubt
    }

    // Less clear headings only matter where text would be published otherwise.
    const isUnclear = isUnderlined || isInDoubt
    const isLikely = isUnderlined
      ? !isInDoubt && hasSections && !SENTENCE_PATTERN.test(text)
      : level === 2
    const isUnknownSection = !isUnclear || (isLikely && !isInWithheld)
    if (isUnknownSection) {
      unknownHeadings.push(text)
      startSection(null, level, isUnclear ? takenFrom : null)
    }
    return isUnknownSection
  }

  let index = 0
  while (index < lines.length) {
    const heading = headings.get(index)
    const isMarker = heading !== undefined && applyHeading(heading)
    const end = index + (heading?.lineCount ?? 1)
    for (const line of lines.slice(index, end)) {
      if (!isMarker) {
        push(state.nested?.target ?? state.parent, line.text)
      }
      lacksProgress ||= state.takenFrom !== null && containsProgress(line, state.takenFrom)
    }
    index = end
  }

  return {
    introduction: introduction.join('\n'),
    titles,
    sections: Object.fromEntries(
      SECTION_NAMES.map((name) => [name, joinBlock(texts[name])])
    ) as ParsedSections,
    unknownHeadings,
    nestedFreeTextCount,
    lacksProgress,
  }
}
