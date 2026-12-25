type StorageName = 'localStorage' | 'sessionStorage'

/** Returns `null` if nothing is stored or the browser denies access. */
export const readStorage = (name: StorageName, key: string): string | null => {
  try {
    return window[name].getItem(key)
  } catch {
    return null
  }
}

export const writeStorage = (name: StorageName, key: string, value: string): void => {
  try {
    window[name].setItem(key, value)
  } catch {
    // Without storage the app only forgets the value on the next visit.
  }
}
