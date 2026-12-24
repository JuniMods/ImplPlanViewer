import type { MarkdownRenderer } from '../utils/parsers/markdownConfig'

export interface UseMarkdownResult {
  render: (content: string) => Promise<string>
  renderInline: (content: string) => Promise<string>
}

let sharedRenderer: Promise<MarkdownRenderer> | null = null

/** Loads the renderer on first use. All components share it. */
const loadRenderer = (): Promise<MarkdownRenderer> => {
  sharedRenderer ??= import('../utils/parsers/markdownConfig')
    .then(({ createMarkdownRenderer }) => createMarkdownRenderer())
    .catch((error: unknown) => {
      // The next call tries again.
      sharedRenderer = null
      throw error
    })

  return sharedRenderer
}

export const useMarkdown = (): UseMarkdownResult => ({
  render: async (content) => (await loadRenderer()).render(content),
  renderInline: async (content) => (await loadRenderer()).renderInline(content),
})
