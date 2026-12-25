// @vitest-environment jsdom
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useThemeStore } from '../../../src/stores/theme'
import { ThemeMode, ThemePreference } from '../../../src/types'
import { stubSystemTheme } from '../../support/stubSystemTheme'

const STORAGE_KEY = 'impl-viewer-theme'

describe('theme store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    stubSystemTheme()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    localStorage.clear()
  })

  it('starts with system mode and resolves effective theme', () => {
    const store = useThemeStore()

    expect(store.mode).toBe(ThemeMode.SYSTEM)
    expect(store.systemPreference).toBe(ThemePreference.LIGHT)
    expect(store.effectiveTheme).toBe(ThemePreference.LIGHT)
    expect(store.isDark).toBe(false)
  })

  it('detects system preference using matchMedia and updates dark flag', () => {
    const store = useThemeStore()

    stubSystemTheme({ isDark: true })

    expect(store.detectSystemPreference()).toBe(ThemePreference.DARK)
    expect(store.systemPreference).toBe(ThemePreference.DARK)
    expect(store.effectiveTheme).toBe(ThemePreference.DARK)
    expect(store.isDark).toBe(true)
  })

  it('cycles mode and persists selection', () => {
    const store = useThemeStore()

    store.setMode(ThemeMode.LIGHT)
    expect(localStorage.getItem(STORAGE_KEY)).toBe(ThemeMode.LIGHT)

    store.toggleMode()
    expect(store.mode).toBe(ThemeMode.DARK)

    store.toggleMode()
    expect(store.mode).toBe(ThemeMode.SYSTEM)
    expect(localStorage.getItem(STORAGE_KEY)).toBe(ThemeMode.SYSTEM)
  })

  it('loads persisted mode when valid and ignores invalid values', () => {
    const store = useThemeStore()

    localStorage.setItem(STORAGE_KEY, ThemeMode.DARK)
    store.loadFromStorage()
    expect(store.mode).toBe(ThemeMode.DARK)

    localStorage.setItem(STORAGE_KEY, 'invalid')
    store.loadFromStorage()
    expect(store.mode).toBe(ThemeMode.DARK)
  })

  it('falls back safely when browser APIs are unavailable', () => {
    const store = useThemeStore()

    vi.stubGlobal('window', undefined)

    expect(store.detectSystemPreference()).toBe(ThemePreference.LIGHT)
    expect(() => store.loadFromStorage()).not.toThrow()
    expect(() => store.saveToStorage()).not.toThrow()
  })

  it('works if the browser denies access to its storage', () => {
    const store = useThemeStore()
    vi.stubGlobal('window', {
      get localStorage(): never {
        throw new Error('denied')
      },
    })

    expect(() => store.loadFromStorage()).not.toThrow()
    store.setMode(ThemeMode.DARK)
    expect(store.effectiveTheme).toBe(ThemePreference.DARK)
  })

  it('ignores invalid mode values passed to setMode', () => {
    const store = useThemeStore()

    store.setMode('invalid-mode' as ThemeMode)

    expect(store.mode).toBe(ThemeMode.SYSTEM)
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  })
})
