export interface Line {
  text: string
  inCode: boolean
}

const FENCE_PATTERN = /^\s*(?:(?:[-*+]|\d+[.)])\s+)?(`{3,}|~{3,})(.*)$/u
const THEMATIC_BREAK_PATTERN = /^\s*(?:(?:-\s*){3,}|(?:\*\s*){3,}|(?:_\s*){3,})$/u
// A character for private use, so it does not appear in plans
const CODE_PLACEHOLDER = '\uE000'
// As in Markdown, only a run of the same length closes the code.
const INLINE_CODE_PATTERN = /(?<!`)(`+)(?!`)(.+?)(?<!`)\1(?!`)/gsu
const COMMENT_START = '<!--'
const COMMENT_END = '-->'

// One slow plan would stop the job for its whole repository. Careful with patterns in this parser:
// if neighbouring parts match the same characters, as in `(.+?)\s*$`, a long run of them tries
// every split. parser-runtime.test.js checks this.

const isClosingFence = (text: string, fence: string): boolean => {
  const candidate = text.trim()
  return candidate.length >= fence.length && candidate === fence.charAt(0).repeat(candidate.length)
}

/**
 * Returns -1 if no code block starts here. An unclosed block counts as text, so that one missing
 * fence does not hide the rest of the plan. `unclosed` remembers the shortest fence of each kind
 * that nothing closes, so many of them do not search the rest of the plan again and again.
 */
const findFenceEnd = (texts: string[], start: number, unclosed: Map<string, number>): number => {
  const [, fence = '', info = ''] = texts[start]?.match(FENCE_PATTERN) ?? []
  const kind = fence.charAt(0)
  if (
    !fence ||
    (kind === '`' && info.includes('`')) ||
    fence.length >= (unclosed.get(kind) ?? Infinity)
  ) {
    return -1
  }

  for (let index = start + 1; index < texts.length; index += 1) {
    if (isClosingFence(texts[index] ?? '', fence)) {
      return index
    }
  }
  unclosed.set(kind, fence.length)
  return -1
}

/** Has as many lines as `toLines`, but leaves comments as they are. */
export const splitLines = (content: string): string[] =>
  content
    .replace(/^\uFEFF/u, '')
    // Not a line ending in Markdown, but `.` in a pattern stops there.
    .replace(/[\u2028\u2029]/gu, ' ')
    .split(/\r\n|\r|\n/u)

/**
 * Splits text into lines and marks code blocks, whose content must not be read as plan structure.
 * Comments that start at the beginning of a line become empty lines, unless nothing closes them.
 */
export const toLines = (content: string): Line[] => {
  const texts = splitLines(content)
  const lastCommentEnd = texts.map((text) => text.includes(COMMENT_END)).lastIndexOf(true)
  const unclosed = new Map<string, number>()
  let codeEnd = -1
  let inComment = false

  return texts.map((text, index) => {
    if (index <= codeEnd) {
      return { text, inCode: true }
    }

    inComment ||= index <= lastCommentEnd && text.trimStart().startsWith(COMMENT_START)
    if (inComment) {
      const end = text.indexOf(COMMENT_END)
      inComment = end < 0
      return { text: inComment ? '' : text.slice(end + COMMENT_END.length), inCode: false }
    }

    codeEnd = findFenceEnd(texts, index, unclosed)
    return { text, inCode: index <= codeEnd }
  })
}

/** Returns the text of a heading of exactly this level. */
export const matchHeading = (text: string, level: number): string | undefined => {
  const [, marks = '', heading = ''] = text.match(/^ {0,3}(#+)(.*)$/u) ?? []
  return marks.length === level ? heading.trim() || undefined : undefined
}

export const isThematicBreak = (text: string): boolean => THEMATIC_BREAK_PATTERN.test(text)

export const getIndent = (text: string): number =>
  (text.match(/^\s*/u)?.[0] ?? '').replaceAll('\t', '    ').length

/** Joins lines without surrounding blank lines and without the `---` that separates sections. */
export const joinBlock = (lines: string[]): string => {
  const hasContent = (text = ''): boolean => text.trim() !== '' && !isThematicBreak(text)
  const start = lines.findIndex((text) => hasContent(text))
  let end = lines.length
  while (end > 0 && !hasContent(lines[end - 1])) {
    end -= 1
  }

  return start < 0 ? '' : lines.slice(start, end).join('\n').trimEnd()
}

/** Removes the common indentation, which Markdown would otherwise read as a code block. */
export const dedent = (lines: string[]): string[] => {
  const common = lines
    .filter((line) => line.trim())
    .reduce((smallest, line) => Math.min(smallest, line.search(/\S/u)), Infinity)
  return lines.map((line) => line.slice(common))
}

// The limits keep many unclosed links or asterisks from searching the whole text each time.
const stripEmphasis = (text: string): string =>
  text
    .replace(/!?\[([^\]]{0,1000})\]\([^)]{0,1000}\)/gu, '$1')
    .replace(/(\*\*|__)(?=\S)(.+?)\1/gsu, '$2')
    .replace(/(?<![\w*])([*_])(?=\S)(.{1,1000}?)(?<=\S)\1(?![\w*])/gsu, '$2')

/** Removes inline Markdown for places that show plain text. */
export const toPlainText = (markdown: string): string => {
  const codeSpans: string[] = []
  const withoutCode = markdown.replace(INLINE_CODE_PATTERN, (_match, _ticks, code: string) => {
    codeSpans.push(code.trim())
    return `${CODE_PLACEHOLDER}${codeSpans.length - 1};`
  })

  return stripEmphasis(withoutCode)
    .replace(/\uE000(\d+);/gu, (_match, index: string) => codeSpans[Number(index)] ?? '')
    .replace(/\s+/gu, ' ')
    .trim()
}

/** Returns the beginning of a text without Markdown, cut at a word boundary. */
export const toExcerpt = (markdown: string, maxLength: number): string => {
  const text = toPlainText(
    toLines(markdown)
      .filter((line) => !line.inCode && !isThematicBreak(line.text))
      .map((line) => line.text.replace(/^\s*(?:#{1,6}|>|[-*+]|\d+[.)])\s+/u, ''))
      .join('\n')
  )

  return text.length <= maxLength ? text : `${text.slice(0, maxLength).replace(/\s+\S*$/u, '')}…`
}
