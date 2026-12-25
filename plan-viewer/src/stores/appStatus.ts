import { defineStore } from 'pinia'

export interface AppError {
  /**
   * `load`: a file of the app did not arrive. `data`: the app was built without usable plan data.
   * `unexpected`: everything else.
   */
  kind: 'load' | 'data' | 'unexpected'
  /** Address to load again. Without it, the current one. */
  target?: string
  details?: string[]
}

interface AppStatusState {
  /** Replaces the page until the next navigation. The address stays, so a reload can help. */
  error: AppError | null
  /** The next page takes noticeably long. `true` from the start, because the data has to load. */
  isLoading: boolean
}

export const useAppStatusStore = defineStore('appStatus', {
  state: (): AppStatusState => ({ error: null, isLoading: true }),

  actions: {
    fail(error: AppError): void {
      this.error = error
      this.isLoading = false
    },

    failUnexpectedly(error: unknown, target?: string): void {
      console.error('Unexpected application error', error)
      this.fail({
        kind: 'unexpected',
        target,
        details: error instanceof Error && error.message ? [error.message] : [],
      })
    },
  },
})
