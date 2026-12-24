import {
  getCurrentInstance,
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

  watch(() => toValue(source).trim(), update, { immediate: true })

  if (getCurrentInstance()) {
    onServerPrefetch(update)
  }

  return { html, error }
}
