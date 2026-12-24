export interface Line {
  text: string
  inCode: boolean
}

const FENCE_PATTERN = /^\s*(?:(?:[-*+]|\d+[.)])\s+)?(`{3,}|~{3,})(.*)$/u
const THEMATIC_BREAK_PATTERN = /^\s*(?:(?:-\s*){3,}|(?:\*\s*){3,}|(?:_\s*){3,})$/u
// A character for private use, so it does not appear in plans
const CODE_PLACEHOLDER = '\uE000'
const INLINE_CODE_PATTERN = /(`+)(.+?)\1/gsu

// Returns -1 if no code block starts here. An unclosed block counts as text, so that one missing
// fence does not hide the rest of the plan.
const findFenceEnd = (texts: string[], start: number): number => {
  const [, fence = '', info = ''] = texts[start]?.match(FENCE_PATTERN) ?? []
  if (!fence || (fence.startsWith('`') && info.includes('`'))) {
    return -1
  }

  return texts.findIndex((text, index) => {
    const candidate = text.trim()
    return (
      index > start &&
      candidate.length >= fence.length &&
      candidate === fence.charAt(0).repeat(candidate.length)
    )
  })
}

/** Splits text into lines and marks code blocks, whose content must not be read as plan structure. */
export const toLines = (content: string): Line[] => {
  const texts = content.replace(/^\uFEFF/u, '').split(/\r\n|\r|\n/u)
  let codeEnd = -1

  return texts.map((text, index) => {
    if (index > codeEnd) {
      codeEnd = findFenceEnd(texts, index)
    }
    return { text, inCode: index <= codeEnd }
  })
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
  const indents = lines.filter((line) => line.trim()).map((line) => line.search(/\S/u))
  const common = Math.min(...indents)
  return lines.map((line) => line.slice(common))
}

const stripEmphasis = (text: string): string =>
  text
    .replace(/!?\[([^\]]*)\]\([^)]*\)/gu, '$1')
    .replace(/(\*\*|__)(?=\S)(.+?)\1/gsu, '$2')
    .replace(/(?<![\w*])([*_])(?=\S)(.+?)(?<=\S)\1(?![\w*])/gsu, '$2')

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
