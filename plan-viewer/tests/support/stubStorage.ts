import { vi } from 'vitest'

const createStorage = (values: Record<string, string>) => ({
  getItem: (key: string) => values[key] ?? null,
  setItem: (key: string, value: string) => {
    values[key] = value
  },
})

/** Gives a test a browser storage. The returned objects show and change what is stored. */
export const stubStorage = (
  local: Record<string, string> = {},
  session: Record<string, string> = {}
) => {
  vi.stubGlobal('window', {
    localStorage: createStorage(local),
    sessionStorage: createStorage(session),
    scrollTo: () => undefined,
  })
  return { local, session }
}
