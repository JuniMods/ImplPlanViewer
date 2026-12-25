import type { ProposedChange } from '../../types'
import { dedent, getIndent, joinBlock, matchHeading, toLines, type Line } from './markdownText.ts'

const EMOJI_PATTERN = /^(?:\p{Extended_Pictographic}|\uFE0F|\u200D)+$/u
const BOLD_START_PATTERN = /^\s*(?:[-*+]\s+)?\*\*([^*]+)\*\*(.*)$/u
const ITEM_PATTERN = /^\s*(?:[-*+]|\d+[.)])\s+/u

type Field = 'what' | 'why' | 'how' | 'details'

interface Block {
  field: Field
  indent: number
  firstLine: string
  lines: string[]
  /** Whether the field has a value, on its line or nested below. */
  hasContent: boolean
}

const parseHeading = (rawHeading: string): Pick<ProposedChange, 'heading' | 'emoji'> => {
  // The space after the number keeps "1.1 Storage" and "2.0 migration" complete.
  const words = rawHeading.replace(/^\d+[.)]\s+/u, '').split(/\s+/u)
  let emojiStart = words.length
  while (emojiStart > 1 && EMOJI_PATTERN.test(words[emojiStart - 1] ?? '')) {
    emojiStart -= 1
  }
  const emoji = words.slice(emojiStart).join(' ')
  return { heading: words.slice(0, emojiStart).join(' '), ...(emoji ? { emoji } : {}) }
}

/** Reads `- **What:** text`, also without the bullet or with the colon outside. */
const parseField = (text: string): { label: string; value: string } | null => {
  const [, bold = '', rest = ''] = text.match(BOLD_START_PATTERN) ?? []
  const name = bold.trim()
  const value = rest.trimStart()

  if (name.endsWith(':')) {
    return { label: name.slice(0, -1).trimEnd(), value }
  }
  return name && value.startsWith(':') ? { label: name, value: value.slice(1).trimStart() } : null
}

const toField = (label: string): Field => {
  const name = label.toLowerCase()
  return name === 'what' || name === 'why' || name === 'how' ? name : 'details'
}

export const isChangeField = (text: string): boolean => {
  const labelled = parseField(text)
  return labelled !== null && toField(labelled.label) !== 'details'
}

/** Text that is not under What, Why or How ends up in `details`, so nothing gets lost. */
const parseFields = (lines: Line[]): Omit<ProposedChange, 'heading' | 'emoji'> => {
  const blocks: Block[] = []
  const startBlock = (field: Field, indent: number, firstLine: string): void => {
    blocks.push({ field, indent, firstLine, lines: [], hasContent: firstLine !== '' })
  }

  for (const { text, inCode } of lines) {
    const current = blocks.at(-1)
    const indent = getIndent(text)
    const isNested = current !== undefined && indent > current.indent
    const labelled = inCode || isNested ? null : parseField(text)

    if (labelled) {
      const field = toField(labelled.label)
      startBlock(field, indent, field === 'details' ? text : labelled.value)
      continue
    }

    // A point next to "- **Why:** text" is not part of it, unless the field is still empty.
    const startsDetails =
      current === undefined
        ? text.trim() !== ''
        : !inCode &&
          !isNested &&
          current.field !== 'details' &&
          ITEM_PATTERN.test(text) &&
          current.hasContent

    if (startsDetails) {
      startBlock('details', indent, text)
    } else if (current) {
      current.lines.push(text)
      current.hasContent ||= isNested && text.trim() !== ''
    }
  }

  const collect = (field: Field): string =>
    blocks
      .filter((block) => block.field === field)
      .map(({ firstLine, lines: rest }) =>
        joinBlock([firstLine, ...(field === 'details' ? rest : dedent(rest))])
      )
      .filter(Boolean)
      .join('\n\n')

  const details = collect('details')
  return {
    what: collect('what'),
    why: collect('why'),
    how: collect('how'),
    ...(details ? { details } : {}),
  }
}

export interface ProposedChangesResult {
  changes: ProposedChange[]
  /** Text above the first heading, which belongs to no change. */
  introduction: string
}

export const parseProposedChanges = (content: string): ProposedChangesResult => {
  const introduction: Line[] = []
  const blocks: { heading: string; lines: Line[] }[] = []

  for (const line of toLines(content)) {
    const heading = line.inCode ? undefined : matchHeading(line.text, 3)
    if (heading !== undefined) {
      blocks.push({ heading, lines: [] })
    } else {
      ;(blocks.at(-1)?.lines ?? introduction).push(line)
    }
  }

  const text = joinBlock(introduction.map((line) => line.text))
  // Without any heading, the whole section is a single change.
  return blocks.length === 0 && text
    ? { changes: [{ heading: '', ...parseFields(introduction) }], introduction: '' }
    : {
        changes: blocks.map(({ heading, lines }) => ({
          ...parseHeading(heading),
          ...parseFields(lines),
        })),
        introduction: text,
      }
}
