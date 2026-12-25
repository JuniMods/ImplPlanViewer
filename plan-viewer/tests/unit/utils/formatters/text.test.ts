import { describe, expect, it } from 'vitest'

import { splitMatches, truncateText } from '../../../../src/utils/formatters/text'

describe('truncateText', () => {
  it('returns empty string for nullish or empty values', () => {
    expect(truncateText(null)).toBe('')
    expect(truncateText(undefined)).toBe('')
    expect(truncateText('   ')).toBe('')
  })

  it('returns text unchanged when no limit is reached', () => {
    expect(truncateText('Plan title', { maxChars: 20, maxLines: 2 })).toBe('Plan title')
  })

  it('truncates by maxChars and appends ellipsis', () => {
    expect(truncateText('abcdefghijklmnop', { maxChars: 10 })).toBe('abcdefghi…')
  })

  it('truncates by maxLines and appends ellipsis', () => {
    expect(truncateText('line 1\nline 2\nline 3', { maxLines: 2 })).toBe('line 1\nline 2…')
  })

  it('applies maxLines and maxChars together', () => {
    expect(truncateText('first line\nsecond line\nthird line', { maxLines: 2, maxChars: 12 })).toBe(
      'first line…'
    )
  })

  it('supports custom ellipsis', () => {
    expect(truncateText('abcdef', { maxChars: 5, ellipsis: '...' })).toBe('ab...')
  })

  it('returns empty output for non-positive limits', () => {
    expect(truncateText('value', { maxChars: 0 })).toBe('')
    expect(truncateText('line 1\nline 2', { maxLines: -1 })).toBe('')
  })

  it('handles custom ellipsis longer than maxChars', () => {
    expect(truncateText('abcdef', { maxChars: 2, ellipsis: '...' })).toBe('...')
  })
})

describe('splitMatches', () => {
  const getMatches = (text: string, query: string): string[] =>
    splitMatches(text, query)
      .filter(({ isMatch }) => isMatch)
      .map((part) => part.text)

  it('finds every occurrence and keeps the text as written', () => {
    const parts = splitMatches('Dock the docking bay', ' dOCK ')

    expect(parts).toEqual([
      { text: 'Dock', isMatch: true },
      { text: ' the ', isMatch: false },
      { text: 'dock', isMatch: true },
      { text: 'ing bay', isMatch: false },
    ])
  })

  it('marks each word of the query, longer ones first', () => {
    expect(getMatches('Auth API error in author list', 'error auth author')).toEqual([
      'Auth',
      'error',
      'author',
    ])
    expect(getMatches('Fix the bug', 'bug  fix')).toEqual(['Fix', 'bug'])
  })

  it('treats the query as plain text', () => {
    expect(getMatches('a.b (c|d) [x-y] $1 \\ a/b', '(c|d)')).toEqual(['(c|d)'])
    expect(getMatches('a.b axb', 'a.b')).toEqual(['a.b'])
    expect(getMatches('[x-y] x', '[x-y]')).toEqual(['[x-y]'])
    expect(getMatches('a\\b', '\\')).toEqual(['\\'])
  })

  it('marks nothing without a query', () => {
    expect(splitMatches('Dock', '  ')).toEqual([{ text: 'Dock', isMatch: false }])
    expect(splitMatches('', '')).toEqual([{ text: '', isMatch: false }])
  })
})
