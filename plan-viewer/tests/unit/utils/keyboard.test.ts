import { describe, expect, it } from 'vitest'

import { isComposing } from '../../../src/utils'

describe('isComposing', () => {
  it.each([
    ['Enter', { isComposing: false, keyCode: 13 }, false],
    ['Enter that accepts a suggestion', { isComposing: true, keyCode: 229 }, true],
    ['the same in browsers that keep the key code', { isComposing: true, keyCode: 13 }, true],
    ['the same in Safari', { isComposing: false, keyCode: 229 }, true],
  ])('recognizes %s', (_name, event, expected) => {
    expect(isComposing(event)).toBe(expected)
  })
})
