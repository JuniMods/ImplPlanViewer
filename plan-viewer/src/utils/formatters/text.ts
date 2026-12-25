export interface TruncateTextOptions {
  maxChars?: number
  maxLines?: number
  ellipsis?: string
}

const DEFAULT_ELLIPSIS = '…'

const appendEllipsis = (value: string, ellipsis: string): string =>
  `${value.replace(/\s+$/u, '')}${ellipsis}`

export const truncateText = (
  value: string | null | undefined,
  options: TruncateTextOptions = {}
): string => {
  if (value == null) {
    return ''
  }

  const source = value.trim()
  if (source.length === 0) {
    return ''
  }

  const ellipsis = options.ellipsis ?? DEFAULT_ELLIPSIS
  const maxLines = options.maxLines
  const maxChars = options.maxChars

  let output = source
  let wasLineTruncated = false

  if (typeof maxLines === 'number' && Number.isFinite(maxLines)) {
    if (maxLines <= 0) {
      return ''
    }

    const lines = output.split(/\r?\n/u)
    if (lines.length > maxLines) {
      output = lines.slice(0, maxLines).join('\n')
      wasLineTruncated = true
    }
  }

  if (typeof maxChars === 'number' && Number.isFinite(maxChars)) {
    if (maxChars <= 0) {
      return ''
    }

    if (output.length > maxChars) {
      const truncatedLength = Math.max(0, maxChars - ellipsis.length)
      return appendEllipsis(output.slice(0, truncatedLength), ellipsis)
    }
  }

  return wasLineTruncated ? appendEllipsis(output, ellipsis) : output
}

export interface TextPart {
  text: string
  isMatch: boolean
}

/** Splits a text at every occurrence of the query, regardless of upper and lower case. */
export const splitMatches = (text: string, query: string): TextPart[] => {
  const needle = query.trim().replace(/[\\^$.*+?()[\]{}|/]/gu, String.raw`\$&`)
  if (!needle) {
    return [{ text, isMatch: false }]
  }

  // The group keeps the matches in the result, at every odd position.
  return text
    .split(new RegExp(`(${needle})`, 'iu'))
    .map((part, index) => ({ text: part, isMatch: index % 2 === 1 }))
    .filter((part) => part.text !== '')
}
