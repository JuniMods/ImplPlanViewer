import { getIndent, isThematicBreak, matchHeading, type Line } from './markdownText.ts'

export interface Heading {
  text: string
  /** Labels in bold or in a quote have the lowest level, 7. */
  level: number
  /** A `label` is no certain heading, but a line of its own that may name a section. */
  kind: 'markdown' | 'label'
  /** Written with `---` or `===` below. */
  isUnderlined: boolean
  /** In a code block or comment that somebody may not have closed. */
  isInDoubt: boolean
  lineCount: number
}

const LABEL_LEVEL = 7
const BOLD_PATTERN = /^(?:\*{2,3}|_{2,3})[^*_]{1,80}(?:\*{2,3}|_{2,3})\s*:?$/u
const UNDERLINE_PATTERN = /^(?:=+|-+)$/u
const BLOCK_START_PATTERN = /^(?:[#>|<]|[-*+]\s|\d+[.)]\s)/u

type Candidate = Pick<Heading, 'text' | 'level' | 'kind'>

const readHeading = (text: string): Candidate | undefined => {
  const level = text.match(/^ {0,3}(#+)/u)?.[1]?.length ?? 0
  const heading = matchHeading(text, level)
  if (heading !== undefined) {
    return { text: heading, level, kind: 'markdown' }
  }

  const content = text.trim()
  // With more indentation, it is a code block or belongs to a list.
  const isLabel = getIndent(text) < 4 && (content.startsWith('>') || BOLD_PATTERN.test(content))
  return isLabel ? { text: content, level: LABEL_LEVEL, kind: 'label' } : undefined
}

/** Finds all headings and labels by the index of their first line. */
export const readHeadings = (lines: Line[]): Map<number, Heading> => {
  const headings = new Map<number, Heading>()
  // Code is content, unless its block is in doubt.
  const texts = lines.map(({ text, inCode, swallowed }) => swallowed ?? (inCode ? '' : text))

  // The next line with text, without the separators between sections
  const nextContents: string[] = []
  for (let index = lines.length - 1; index >= 0; index -= 1) {
    const next = lines[index + 1]?.text ?? ''
    nextContents[index] =
      next.trim() && !isThematicBreak(next) ? next : (nextContents[index + 1] ?? '')
  }

  // The lines of the current paragraph, which `---` or `===` turns into a heading
  let start = 0
  let followsText = false

  texts.forEach((text, index) => {
    const content = text.trim()
    const isInDoubt = lines[index]?.swallowed !== undefined

    if (start < index && UNDERLINE_PATTERN.test(content)) {
      const next = nextContents[index] ?? ''
      // A separator right below the last sentence of a section is no underline.
      const isSeparator =
        content.startsWith('-') && (next === '' || /^ {0,3}#{1,2}(?!#)/u.test(next))
      if (!isSeparator) {
        // Otherwise the text may belong to a list or quote, and the line below is a separator.
        const isCertain = !followsText && getIndent(texts[start] ?? '') === 0
        headings.set(start, {
          text: texts.slice(start, index).join(' ').trim(),
          level: content.startsWith('=') ? 1 : 2,
          kind: isCertain ? 'markdown' : 'label',
          isUnderlined: true,
          isInDoubt,
          lineCount: index - start + 1,
        })
      }
      start = index + 1
      followsText = false
      return
    }

    const heading = readHeading(text)
    if (heading !== undefined) {
      headings.set(index, { ...heading, isUnderlined: false, isInDoubt, lineCount: 1 })
    }

    const isParagraph =
      content !== '' &&
      heading === undefined &&
      !BLOCK_START_PATTERN.test(content) &&
      !isThematicBreak(content)
    if (!isParagraph) {
      start = index + 1
      followsText = content !== '' && heading?.kind !== 'markdown' && !isThematicBreak(content)
    }
  })

  return headings
}
