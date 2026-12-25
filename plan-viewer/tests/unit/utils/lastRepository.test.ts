import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { getRememberedRepository, rememberRepository } from '../../../src/utils'
import { createRepository } from '../../support/createRepository'
import { stubStorage } from '../../support/stubStorage'

describe('last repository', () => {
  beforeEach(() => {
    stubStorage()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('keeps the full name', () => {
    rememberRepository(createRepository(1, 'acme/all'))

    expect(getRememberedRepository()).toBe('acme/all')
  })

  it('does not return the choice of all repositories like the name of one', () => {
    rememberRepository(null)

    expect(getRememberedRepository()).toBeNull()
  })
})
