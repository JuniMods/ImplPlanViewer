import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'

import { isMarkdownFailing, useMarkdownHtml } from '../../../src/composables'

/** Lets each test decide when, and in which order, the render calls finish. */
const createManualRender = () => {
  const calls = new Map<string, { resolve: (html: string) => void; reject: (e: Error) => void }>()
  const render = (content: string) =>
    new Promise<string>((resolve, reject) => {
      calls.set(content, { resolve, reject })
    })

  return { calls, render }
}

const flush = async (): Promise<void> => {
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve))
}

describe('useMarkdownHtml', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('ignores a result that arrives after the source changed', async () => {
    const { calls, render } = createManualRender()
    const source = ref('plan A')
    const scope = effectScope()
    const { html } = scope.run(() => useMarkdownHtml(render, source))!

    source.value = 'plan B'
    await nextTick()
    calls.get('plan B')?.resolve('<p>B</p>')
    calls.get('plan A')?.resolve('<p>A</p>')
    await flush()

    expect(html.value).toBe('<p>B</p>')
    scope.stop()
  })

  it('stays empty when the new source is empty', async () => {
    const { calls, render } = createManualRender()
    const source = ref('plan A')
    const scope = effectScope()
    const { html } = scope.run(() => useMarkdownHtml(render, source))!

    source.value = '  '
    await nextTick()
    calls.get('plan A')?.resolve('<p>A</p>')
    await flush()

    expect(html.value).toBe('')
    scope.stop()
  })

  it('reports only errors of the current source', async () => {
    const { calls, render } = createManualRender()
    const source = ref('plan A')
    const scope = effectScope()
    const { html, error } = scope.run(() => useMarkdownHtml(render, source))!

    source.value = 'plan B'
    await nextTick()
    calls.get('plan A')?.reject(new Error('outdated'))
    await flush()
    expect(error.value).toBeNull()

    calls.get('plan B')?.reject(new Error('current'))
    await flush()
    expect(error.value?.message).toBe('current')
    expect(html.value).toBe('')
    scope.stop()
  })
  it('says that a text of the page stays unformatted, until it is gone', async () => {
    const broken = createManualRender()
    const fine = createManualRender()
    const source = ref('plan A')
    const scope = effectScope()
    scope.run(() => {
      useMarkdownHtml(broken.render, source)
      useMarkdownHtml(fine.render, 'other text')
    })

    const error = new Error('chunk is missing')
    broken.calls.get('plan A')?.reject(error)
    fine.calls.get('other text')?.resolve('<p>other text</p>')
    await flush()
    expect(isMarkdownFailing.value).toBe(true)
    expect(console.error).toHaveBeenCalledWith(expect.any(String), error)

    source.value = 'plan B'
    await flush()
    expect(isMarkdownFailing.value).toBe(false)

    broken.calls.get('plan B')?.reject(error)
    await flush()
    expect(isMarkdownFailing.value).toBe(true)
    scope.stop()
    expect(isMarkdownFailing.value).toBe(false)
  })
})
