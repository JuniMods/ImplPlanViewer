export const ThemeMode = {
  SYSTEM: 'system',
  LIGHT: 'light',
  DARK: 'dark',
} as const

export type ThemeMode = (typeof ThemeMode)[keyof typeof ThemeMode]

export const ThemePreference = {
  LIGHT: 'light',
  DARK: 'dark',
} as const

export type ThemePreference = (typeof ThemePreference)[keyof typeof ThemePreference]

export interface ThemeState {
  mode: ThemeMode
  systemPreference: ThemePreference
}

export interface ThemeConfig {
  storageKey: string
  defaultMode: ThemeMode
  fallbackPreference: ThemePreference
}
