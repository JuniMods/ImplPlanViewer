// @vitest-environment jsdom
import { createPinia, setActivePinia } from 'pinia'
import { effectScope, nextTick, type EffectScope } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useTheme } from '../../../src/composables/useTheme'
import { ThemeMode, ThemePreference } from '../../../src/types'
import { stubSystemTheme } from '../../support/stubSystemTheme'

const STORAGE_KEY = 'impl-viewer-theme'

const getShownTheme = () => document.documentElement.getAttribute('data-theme')

describe('useTheme composable', () => {
  let scope: EffectScope

  const runUseTheme = () => {
    const theme = scope.run(useTheme)
    if (!theme) {
      throw new Error('The scope did not run.')
    }
    return theme
  }

  beforeEach(() => {
    setActivePinia(createPinia())
    scope = effectScope()
  })

  afterEach(() => {
    scope.stop()
    vi.unstubAllGlobals()
    localStorage.clear()
    document.documentElement.removeAttribute('data-theme')
  })

  it('loads stored mode, resolves theme, and applies it to document', () => {
    stubSystemTheme()
    localStorage.setItem(STORAGE_KEY, ThemeMode.DARK)

    const theme = runUseTheme()

    expect(theme.mode.value).toBe(ThemeMode.DARK)
    expect(theme.effectiveTheme.value).toBe(ThemePreference.DARK)
    expect(getShownTheme()).toBe(ThemePreference.DARK)
  })

  it('reacts to mode changes and persists selection through the store', async () => {
    stubSystemTheme()
    const theme = runUseTheme()

    theme.setMode(ThemeMode.LIGHT)
    await nextTick()
    expect(localStorage.getItem(STORAGE_KEY)).toBe(ThemeMode.LIGHT)
    expect(getShownTheme()).toBe(ThemePreference.LIGHT)

    theme.toggleMode()
    await nextTick()
    expect(theme.mode.value).toBe(ThemeMode.DARK)
    expect(getShownTheme()).toBe(ThemePreference.DARK)
  })

  it('follows the system only in system mode, but always knows its current theme', async () => {
    const system = stubSystemTheme()
    const theme = runUseTheme()

    system.change(true)
    await nextTick()
    expect(theme.systemPreference.value).toBe(ThemePreference.DARK)
    expect(getShownTheme()).toBe(ThemePreference.DARK)

    theme.setMode(ThemeMode.LIGHT)
    await nextTick()
    expect(getShownTheme()).toBe(ThemePreference.LIGHT)

    theme.setMode(ThemeMode.DARK)
    system.change(false)
    await nextTick()
    expect(getShownTheme()).toBe(ThemePreference.DARK)

    theme.setMode(ThemeMode.SYSTEM)
    await nextTick()
    expect(getShownTheme()).toBe(ThemePreference.LIGHT)
  })

  it.each(['cleanup', 'the end of its scope'])('stops following the system after %s', (reason) => {
    const system = stubSystemTheme()
    const theme = runUseTheme()

    if (reason === 'cleanup') {
      theme.cleanup()
    } else {
      scope.stop()
    }
    system.change(true)

    expect(theme.systemPreference.value).toBe(ThemePreference.LIGHT)
  })
})
