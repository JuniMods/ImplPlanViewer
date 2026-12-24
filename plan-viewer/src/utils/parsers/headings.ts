import { getIndent, isThematicBreak, matchHeading, type Line } from './markdownText.ts'

export interface Heading {
  text: string
  /** Lines that only look like a heading have the lowest level, 7. */
  level: number
  /**
   * - `markdown`: a heading for every reader of the plan
   * - `similar`: looks like one, e.g. a bold line or `> ## Notes`
   * - `swallowed`: in a code block or comment that somebody may not have closed
   */
  kind: 'markdown' | 'similar' | 'swallowed'
  /** Written with `---` or `===` below. */
  isUnderlined: boolean
  lineCount: number
  /** The next line with text */
  nextText: string
}

const LOWEST_LEVEL = 7
const HASH_PATTERN = /^[\s\p{Cf}>]*(?:(?:[-*+]|\d+[.)])\s+)*(#+)\s(.*)$/u
// A sentence in bold is no heading.
const BOLD_PATTERN = /^(?:\*{2,3}|_{2,3})([^*_.!?]{1,80})(?:\*{2,3}|_{2,3})\s*:?$/u
const HTML_PATTERN = /^<(?:h([1-6])|summary)\b[^<>]*>(.*)$/iu
const DETAILS_PATTERN = /^<details[^<>]*>\s*/iu
const QUOTE_PATTERN = /^[\s\p{Cf}]*>[\s\p{Cf}>]*/u
const COMMENT_PATTERN = /^\s*<!--.*?-->/u
const UNDERLINE_PATTERN = /^(?:=+|-+)$/u
const BLOCK_START_PATTERN = /^(?:[#>|<]|[-*+]\s|\d+[.)]\s)/u

type Candidate = Pick<Heading, 'text' | 'level'>

const readMarkedHeading = (text: string): Candidate | undefined => {
  const [, marks, heading = ''] = text.match(HASH_PATTERN) ?? []
  if (marks !== undefined) {
    return { text: heading.trim(), level: marks.length }
  }

  const unquoted = text.replace(QUOTE_PATTERN, '').trim()
  const [, bold] = unquoted.match(BOLD_PATTERN) ?? []
  if (bold !== undefined) {
    return { text: bold, level: LOWEST_LEVEL }
  }

  const [, level = LOWEST_LEVEL, html] =
    unquoted.replace(DETAILS_PATTERN, '').match(HTML_PATTERN) ?? []
  return html === undefined ? undefined : { text: html, level: Number(level) }
}

const readHashHeading = (text: string): Candidate | undefined => {
  const level = text.match(/^ {0,3}(#+)/u)?.[1]?.length ?? 0
  const heading = matchHeading(text, level)
  return heading === undefined ? undefined : { text: heading, level }
}

/** Finds all headings by the index of their first line. */
export const readHeadings = (lines: Line[]): Map<number, Heading> => {
  const headings = new Map<number, Heading>()
  // Code is content, unless its block is in doubt.
  const texts = lines.map(({ text, inCode, swallowed }) =>
    (swallowed ?? (inCode ? '' : text)).replace(COMMENT_PATTERN, '')
  )

  const nextTexts: string[] = []
  // Without the separators between sections
  const nextContents: string[] = []
  for (let index = lines.length - 1; index >= 0; index -= 1) {
    const next = lines[index + 1]?.text ?? ''
    nextTexts[index] = next.trim() ? next : (nextTexts[index + 1] ?? '')
    nextContents[index] =
      next.trim() && !isThematicBreak(next) ? next : (nextContents[index + 1] ?? '')
  }

  const add = (index: number, heading: Omit<Heading, 'nextText'>): void => {
    const nextText = nextTexts[index + heading.lineCount - 1] ?? ''
    headings.set(index, { ...heading, nextText })
  }

  // The lines of the current paragraph, which `---` or `===` turns into a heading
  let start = 0
  let isQuoted = false
  let followsText = false

  texts.forEach((text, index) => {
    const isSwallowed = lines[index]?.swallowed !== undefined
    const unquoted = text.replace(QUOTE_PATTERN, '')
    const content = unquoted.trim()
    const wasQuoted = isQuoted
    isQuoted = unquoted !== text

    if (start < index && UNDERLINE_PATTERN.test(content) && isQuoted === wasQuoted) {
      const next = nextContents[index] ?? ''
      // A separator right below the last sentence of a section is no underline.
      const isSeparator =
        content.startsWith('-') && (next === '' || /^ {0,3}#{1,2}(?!#)/u.test(next))
      if (!isSeparator) {
        const isCertain =
          !isSwallowed && !isQuoted && !followsText && getIndent(texts[start] ?? '') === 0
        add(start, {
          text: texts.slice(start, index).join(' ').trim(),
          level: content.startsWith('=') ? 1 : 2,
          kind: isSwallowed ? 'swallowed' : isCertain ? 'markdown' : 'similar',
          isUnderlined: true,
          lineCount: index - start + 1,
        })
      }
      start = index + 1
      followsText = false
      return
    }

    const markdownHeading = readHashHeading(text)
    const heading = markdownHeading ?? readMarkedHeading(text)
    if (heading !== undefined) {
      const kind = isSwallowed ? 'swallowed' : markdownHeading ? 'markdown' : 'similar'
      add(index, { ...heading, kind, isUnderlined: false, lineCount: 1 })
    }

    const isParagraph =
      content !== '' &&
      heading === undefined &&
      !BLOCK_START_PATTERN.test(content) &&
      !isThematicBreak(content)
    if (!isParagraph || (start < index && isQuoted !== wasQuoted)) {
      start = isParagraph ? index : index + 1
      // Text right below a list belongs to the list.
      followsText = content !== '' && heading === undefined && !isThematicBreak(content)
    }
  })

  return headings
}
