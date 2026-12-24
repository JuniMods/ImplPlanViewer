import { describe, expect, it } from 'vitest'

import {
  dedent,
  joinBlock,
  toExcerpt,
  toLines,
  toPlainText,
} from '../../../src/utils/parsers/markdownText'

const getCodeLines = (content: string): string[] =>
  toLines(content)
    .filter((line) => line.inCode)
    .map((line) => line.text)

describe('toLines', () => {
  it('splits at every kind of line ending and drops a byte order mark', () => {
    expect(toLines('\uFEFFa\r\nb\rc\nd').map((line) => line.text)).toEqual(['a', 'b', 'c', 'd'])
  })

  it('marks fenced code, also inside of lists and with nested fences', () => {
    expect(getCodeLines('a\n```md\n## x\n```\nb')).toEqual(['```md', '## x', '```'])
    expect(getCodeLines('- ~~~\n  x\n  ~~~\n- y')).toEqual(['- ~~~', '  x', '  ~~~'])
    expect(getCodeLines('````\n```\n````\nb')).toEqual(['````', '```', '````'])
  })

  it('treats an unclosed fence and inline code as text', () => {
    expect(getCodeLines('```js\n## Notes')).toEqual([])
    expect(getCodeLines('```a``` b\n```')).toEqual([])
  })
})

describe('joinBlock', () => {
  it('removes blank lines and separators around the text only', () => {
    expect(joinBlock(['', '  a', '---', 'b', '', '---', ''])).toBe('  a\n---\nb')
    expect(joinBlock(['', '***'])).toBe('')
  })
})

describe('dedent', () => {
  it('keeps relative indentation', () => {
    expect(dedent(['    - a', '', '      - b'])).toEqual(['- a', '', '  - b'])
  })
})

describe('toPlainText', () => {
  it.each([
    ['Use `a_b_c` and **bold _text_**', 'Use a_b_c and bold text'],
    ['See [the *docs*](https://example.com) now', 'See the docs now'],
    ['snake_case_name, 2 * 3 * 4', 'snake_case_name, 2 * 3 * 4'],
    ['`**not bold**`\n  next', '**not bold** next'],
  ])('%s', (markdown, expected) => {
    expect(toPlainText(markdown)).toBe(expected)
  })
})

describe('toExcerpt', () => {
  it('drops block syntax and cuts at a word', () => {
    expect(toExcerpt('### Why\n- **One**\n- two\n\n```\ncode\n```', 100)).toBe('Why One two')
    expect(toExcerpt('alpha beta gamma', 13)).toBe('alpha beta…')
  })
})
