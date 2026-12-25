import { vi } from 'vitest'

/** jsdom has no `matchMedia`. The returned object plays the operating system. */
export const stubSystemTheme = ({ isDark = false } = {}) => {
  const target = new EventTarget()
  const query = Object.assign(target, { matches: isDark })
  vi.stubGlobal('matchMedia', () => query)

  return {
    change: (matches: boolean) => {
      query.matches = matches
      target.dispatchEvent(Object.assign(new Event('change'), { matches }))
    },
  }
}
