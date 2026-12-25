import { PlanType, Priority } from '../../types/plan.ts'
import { toLines } from './markdownText.ts'

export interface FrontmatterData {
  type: PlanType
  /** `null` if the plan does not name a scope. */
  scope: string | null
  priority: Priority
  issues: string[]
}

const FIELD_PATTERN = /^\s*>\s*\*\*\s*(type|scope|priority)\s*(?::\s*\*\*|\*\*\s*:)(.*)$/iu

/** Removes quotes or backticks around the whole value, but not from `` `A` and `B` ``. */
const unquote = (value: string): string => {
  if (value === '``') {
    return ''
  }

  const quote = value.match(/^(?:`+|["'])/u)?.[0] ?? ''
  const content = value.slice(quote.length, -quote.length)
  return quote && value === `${quote}${content}${quote}` && !content.includes(quote)
    ? content.trim()
    : value
}

const toComparable = (value: string): string => value.toLowerCase().replace(/[\s_-]+/gu, '')

/** Also accepts other spellings of a known value, e.g. `Bug-Fix` or `bugfix`. */
const findValue = <T extends string>(allowed: Record<string, T>, value = ''): T | undefined =>
  Object.values(allowed).find((entry) => toComparable(entry) === toComparable(value))

/** Reads the `> **Type:** …` block above the first section. */
export const parseFrontmatter = (content: string): FrontmatterData => {
  const fields = new Map<string, string>()

  for (const { text, inCode } of toLines(content)) {
    if (inCode) {
      continue
    }
    if (/^ {0,3}##(?!#)/u.test(text)) {
      break
    }

    const [, name = '', value = ''] = text.match(FIELD_PATTERN) ?? []
    if (name && !fields.has(name.toLowerCase())) {
      fields.set(name.toLowerCase(), unquote(value.trim()))
    }
  }

  const type = findValue(PlanType, fields.get('type')) ?? PlanType.UNKNOWN
  const priority = findValue(Priority, fields.get('priority')) ?? Priority.UNKNOWN
  const scope = fields.get('scope') || null

  return {
    type,
    scope,
    priority,
    issues: [
      ...(type !== PlanType.UNKNOWN ? [] : ['Invalid or missing Type frontmatter']),
      ...(scope ? [] : ['Missing Scope frontmatter']),
      ...(priority !== Priority.UNKNOWN ? [] : ['Invalid or missing Priority frontmatter']),
    ],
  }
}
