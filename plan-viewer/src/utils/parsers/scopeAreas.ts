import type { ProposedChange, ScopeArea } from '../../types'
import { ScopeAreaChangeType, ScopeAreaSource } from '../../types/plan.ts'
import { toPlainText } from './markdownText.ts'

const CHANGE_VERBS: Record<ScopeAreaChangeType, string> = {
  [ScopeAreaChangeType.ADD]: 'add|create|introduce|implement|build',
  [ScopeAreaChangeType.MODIFY]:
    'modify|update|change|refactor|improve|enhance|replace|migrate|extend|expand|extract|move|rename|split|fix|harden|restrict',
  [ScopeAreaChangeType.REMOVE]: 'remove|delete|deprecate|drop',
}
const CHANGE_TYPES = Object.values(ScopeAreaChangeType)
const CHANGE_VERB_PATTERN = new RegExp(
  `\\b(?:${CHANGE_TYPES.map((type) => `(${CHANGE_VERBS[type]})`).join('|')})\\b`,
  'iu'
)

/** Splits at commas and semicolons, but not inside of brackets or code. */
export const splitScope = (scope: string): string[] => {
  const parts = ['']
  let depth = 0
  let inCode = false

  for (const character of scope) {
    if (character === '`') {
      inCode = !inCode
    } else if (!inCode && '([{'.includes(character)) {
      depth += 1
    } else if (!inCode && ')]}'.includes(character)) {
      depth = Math.max(0, depth - 1)
    } else if (!inCode && depth === 0 && ',;'.includes(character)) {
      parts.push('')
      continue
    }
    parts.push(`${parts.pop() ?? ''}${character}`)
  }

  return [...new Set(parts.map(toPlainText).filter(Boolean))]
}

/** `Client UI (dialogs, toasts)` is about the area `Client UI`. */
const removeDetails = (name: string): string => name.replace(/\s*\([^()]*\)$/u, '') || name

const getChangeAreaName = (change: ProposedChange): string =>
  removeDetails(toPlainText(change.heading))

/** The first verb decides, so "Add delete button" adds something. Names in code are no verbs. */
const detectChangeType = ({
  heading,
  what,
  how,
}: ProposedChange): ScopeAreaChangeType | undefined => {
  const match = [what, heading, how]
    .map((text) => text.replace(/`[^`]*`/gu, '').match(CHANGE_VERB_PATTERN))
    .find((result) => result !== null)
  return match ? CHANGE_TYPES.find((_type, index) => match[index + 1]) : undefined
}

/**
 * Index of the change about this area, or -1 if only the scope names it. Of several changes, it is
 * the one that decided the kind of change of the area.
 */
export const findScopeAreaChange = (area: ScopeArea, changes: ProposedChange[]): number => {
  const isAboutArea = (change: ProposedChange): boolean =>
    getChangeAreaName(change).toLowerCase() === area.name.toLowerCase()
  const index = changes.findIndex(
    (change) => isAboutArea(change) && detectChangeType(change) === area.changeType
  )

  return index >= 0 ? index : changes.findIndex(isAboutArea)
}

const toComparable = (text: string): string => text.replace(/\s+/gu, ' ').toLowerCase()

// `\b` only knows ASCII letters.
const isWordCharacter = (character = ''): boolean => /[\p{L}\p{N}]/u.test(character)

/** Counts whole words. A pattern per name would be slow for many names and fail for long ones. */
const countMentions = (text: string, name: string): number => {
  let count = 0
  let start = text.indexOf(name)
  while (start >= 0) {
    const end = start + name.length
    const isWholeWord = !isWordCharacter(text[start - 1]) && !isWordCharacter(text[end])
    count += isWholeWord ? 1 : 0
    start = text.indexOf(name, isWholeWord ? end : start + 1)
  }
  return count
}

export const parseScopeAreas = (
  content: string,
  scope: string | null,
  changes: ProposedChange[]
): ScopeArea[] => {
  const areas = new Map<string, Omit<ScopeArea, 'mentions'>>()

  for (const name of splitScope(scope ?? '').map(removeDetails)) {
    const key = name.toLowerCase()
    areas.set(key, areas.get(key) ?? { name, source: ScopeAreaSource.FRONTMATTER })
  }

  for (const change of changes) {
    const name = getChangeAreaName(change)
    if (!name) {
      continue
    }

    const area = areas.get(name.toLowerCase()) ?? { name, source: ScopeAreaSource.HEADING }
    const changeType = area.changeType ?? detectChangeType(change)
    areas.set(name.toLowerCase(), { ...area, ...(changeType ? { changeType } : {}) })
  }

  const text = toComparable(content.replaceAll('`', ''))
  return [...areas.values()].map((area) => ({
    ...area,
    mentions: Math.max(1, countMentions(text, toComparable(area.name))),
  }))
}
