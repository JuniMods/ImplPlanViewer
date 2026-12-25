import { describe, expect, it } from 'vitest'

import { isHttpUrl } from '../../../../src/utils/formatters/urls'

describe('isHttpUrl', () => {
  it('accepts absolute http(s) URLs only', () => {
    expect(isHttpUrl('https://example.com/a')).toBe(true)
    expect(isHttpUrl('http://example.com')).toBe(true)

    for (const value of ['javascript:void 0', ' JavaScript:void 0', 'data:text/html,x', '/a', '']) {
      expect(isHttpUrl(value)).toBe(false)
    }
    expect(isHttpUrl(undefined)).toBe(false)
    expect(isHttpUrl(42)).toBe(false)
  })
})
