import {
  computed,
  getCurrentInstance,
  getCurrentScope,
  nextTick,
  onScopeDispose,
  onServerPrefetch,
  reactive,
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

const failedRenders = reactive(new Set<symbol>())

/** Some text on the page shows its Markdown, because the renderer did not arrive or failed. */
export const isMarkdownFailing = computed(() => failedRenders.size > 0)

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
  const id = Symbol('markdown')
  let latestRequest = 0

  const update = async (): Promise<void> => {
    const request = ++latestRequest
    const content = toValue(source).trim()

    html.value = ''
    error.value = null
    failedRenders.delete(id)

    if (!content) {
      return
    }

    try {
      const rendered = await render(content)
      if (request === latestRequest) {
        html.value = rendered
      }
    } catch (renderError: unknown) {
      console.error('Markdown could not be rendered', renderError)
      if (request === latestRequest) {
        failedRenders.add(id)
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

  if (getCurrentScope()) {
    onScopeDispose(() => {
      latestRequest += 1
      failedRenders.delete(id)
    })
  }
  if (getCurrentInstance()) {
    onServerPrefetch(update)
  }

  return { html, error }
}
