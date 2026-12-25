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

  it('keeps a line together at characters that only patterns take for its end', () => {
    expect(toLines('a\u2028b\u2029c').map((line) => line.text)).toEqual(['a b c'])
  })

  it('marks fenced code, also inside of lists and with nested fences', () => {
    expect(getCodeLines('a\n```md\n## x\n```\nb')).toEqual(['```md', '## x', '```'])
    expect(getCodeLines('- ~~~\n  x\n  ~~~\n- y')).toEqual(['- ~~~', '  x', '  ~~~'])
    expect(getCodeLines('````\n```\n````\nb')).toEqual(['````', '```', '````'])
  })

  it('treats an unclosed fence and inline code as text', () => {
    expect(getCodeLines('```js\n## Notes')).toEqual([])
    expect(getCodeLines('```a``` b\n```')).toEqual([])
    expect(getCodeLines('````\n```\na\n```')).toEqual(['```', 'a', '```'])
    expect(getCodeLines('```\n~~~\na\n~~~')).toEqual(['~~~', 'a', '~~~'])
  })

  it('names lines that an unclosed code block or comment may have swallowed', () => {
    const getSwallowed = (content: string): (string | undefined)[] =>
      toLines(content).flatMap(({ swallowed }) => swallowed ?? [])

    expect(getSwallowed('```md\n## x\n```\n<!--\n## y\n-->\n- ```\n  z\n  ```')).toEqual([])
    expect(getSwallowed('```\n## x\n```sh\ny\n```\nz')).toEqual(['## x', '```sh', 'y', '```'])
    expect(getSwallowed('```\n## x\n```\ny\n```')).toEqual(['```', '## x', '```'])
    expect(getSwallowed('- ```\n## x\n  ```')).toEqual(['## x'])
    expect(getSwallowed('<!--\n## x\n<!-- y -->')).toEqual(['<!--', '## x'])
    expect(getSwallowed('<!--\n## x\ny --> z')).toEqual(['<!--', '## x'])
  })

  it('drops comments, but not from code and not without an end', () => {
    const getTexts = (content: string): string[] => toLines(content).map((line) => line.text)

    expect(getTexts('a\n<!-- b -->\n  <!--\n- [ ] c\n```\n--> d\ne')).toEqual([
      'a',
      '',
      '',
      '',
      '',
      ' d',
      'e',
    ])
    expect(getTexts('<!-- a\n- [ ] b')).toEqual(['<!-- a', '- [ ] b'])
    expect(getTexts('```\n<!-- a -->\n```')).toEqual(['```', '<!-- a -->', '```'])
    expect(getTexts('Write `<!--` and `-->`')).toEqual(['Write `<!--` and `-->`'])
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
    ['``a `b` c`` and ``` d', 'a `b` c and ``` d'],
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
