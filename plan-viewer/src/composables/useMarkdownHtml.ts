import {
  getCurrentInstance,
  nextTick,
  onServerPrefetch,
  ref,
  toValue,
  watch,
  type MaybeRefOrGetter,
  type Ref,
} from 'vue'

export interface UseMarkdownHtmlResult {
  html: Readonly<Ref<string>>
  error: Readonly<Ref<Error | null>>
}

const pendingRenders = new Set<Promise<void>>()

/** Resolves once all Markdown is visible. Until then the page still changes its height. */
export const waitForMarkdown = async (): Promise<void> => {
  while (pendingRenders.size > 0) {
    await Promise.all(pendingRenders)
  }
  await nextTick()
}

/** Renders `source` and drops results that are outdated because `source` changed meanwhile. */
export const useMarkdownHtml = (
  render: (content: string) => Promise<string>,
  source: MaybeRefOrGetter<string>
): UseMarkdownHtmlResult => {
  const html = ref('')
  const error = ref<Error | null>(null)
  let latestRequest = 0

  const update = async (): Promise<void> => {
    const request = ++latestRequest
    const content = toValue(source).trim()

    html.value = ''
    error.value = null

    if (!content) {
      return
    }

    try {
      const rendered = await render(content)
      if (request === latestRequest) {
        html.value = rendered
      }
    } catch (renderError: unknown) {
      if (request === latestRequest) {
        error.value =
          renderError instanceof Error ? renderError : new Error('Failed to render markdown')
      }
    }
  }

  const updateAndTrack = (): void => {
    const pending = update().finally(() => pendingRenders.delete(pending))
    pendingRenders.add(pending)
  }

  watch(() => toValue(source).trim(), updateAndTrack, { immediate: true })

  if (getCurrentInstance()) {
    onServerPrefetch(update)
  }

  return { html, error }
}
