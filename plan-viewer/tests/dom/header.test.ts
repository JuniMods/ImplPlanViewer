// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'

import { click, get, getControl, isFocused, mountApp, query } from '../support/mountApp'

describe('header', () => {
  it('switches the theme and remembers it', async () => {
    await mountApp()
    const getTheme = () => document.documentElement.getAttribute('data-theme')
    const button = get('theme-toggle')
    expect([getTheme(), button.getAttribute('aria-label')]).toEqual([
      'light',
      'Switch theme (current: system)',
    ])

    await click(button)
    await click(button)

    expect([getTheme(), button.getAttribute('aria-label')]).toEqual([
      'dark',
      'Switch theme (current: dark)',
    ])
    expect(localStorage.getItem('impl-viewer-theme')).toBe('dark')
  })

  it('has a link that skips it without changing the address', async () => {
    const { getAddress } = await mountApp()

    await click(getControl('Skip to main content'))

    expect(isFocused(query('#main-content'))).toBe(true)
    expect(getAddress()).toBe('/?repo=all')
    expect(window.location.hash).toBe('')
  })
})
