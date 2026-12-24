import type { ProposedChange } from '../../types'
import { dedent, getIndent, joinBlock, toLines, type Line } from './markdownText.ts'

const HEADING_PATTERN = /^ {0,3}###(?!#)\s*(?:\d+[.)]\s*)?(.+?)\s*$/u
const TRAILING_EMOJI_PATTERN = /^(.*?)\s+((?:\p{Extended_Pictographic}|\uFE0F|\u200D|\s)+)$/u
// `- **What:** text`, also without the bullet or with the colon outside
const FIELD_PATTERN = /^\s*(?:[-*+]\s+)?\*\*\s*([^*]+?)\s*(?::\s*\*\*|\*\*\s*:)\s*(.*)$/u
const ITEM_PATTERN = /^\s*(?:[-*+]|\d+[.)])\s+/u

type Field = 'what' | 'why' | 'how' | 'details'

interface Block {
  field: Field
  indent: number
  firstLine: string
  lines: string[]
}

const parseHeading = (rawHeading: string): Pick<ProposedChange, 'heading' | 'emoji'> => {
  const [, heading = '', emoji = ''] = rawHeading.match(TRAILING_EMOJI_PATTERN) ?? []
  return heading ? { heading, emoji } : { heading: rawHeading }
}

const toField = (label: string): Field => {
  const name = label.toLowerCase()
  return name === 'what' || name === 'why' || name === 'how' ? name : 'details'
}

const hasOwnContent = ({ firstLine, indent, lines }: Block): boolean =>
  firstLine !== '' || lines.some((line) => line.trim() !== '' && getIndent(line) > indent)

/** Text that is not under What, Why or How ends up in `details`, so nothing gets lost. */
const parseFields = (lines: Line[]): Omit<ProposedChange, 'heading' | 'emoji'> => {
  const blocks: Block[] = []

  for (const { text, inCode } of lines) {
    const current = blocks.at(-1)
    const indent = getIndent(text)
    const isNested = current !== undefined && indent > current.indent
    const [, label, value = ''] = (inCode || isNested ? null : text.match(FIELD_PATTERN)) ?? []

    if (label !== undefined) {
      const field = toField(label)
      blocks.push({ field, indent, firstLine: field === 'details' ? text : value, lines: [] })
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
          hasOwnContent(current)

    if (startsDetails) {
      blocks.push({ field: 'details', indent, firstLine: text, lines: [] })
    } else {
      current?.lines.push(text)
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
    const heading = line.inCode ? undefined : line.text.match(HEADING_PATTERN)?.[1]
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
