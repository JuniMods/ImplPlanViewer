import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const createHighlighterCore = vi.hoisted(() => vi.fn())

vi.mock('shiki/core', async (importOriginal) => {
  const original = await importOriginal<typeof import('shiki/core')>()
  createHighlighterCore.mockImplementation(original.createHighlighterCore)
  return { ...original, createHighlighterCore }
})

const CODE_BLOCK = '```ts\nconst value = 42\n```'

/** The renderer is shared for the lifetime of the module, so every test loads a fresh one. */
const loadUseMarkdown = async () =>
  (await import('../../../src/composables/useMarkdown')).useMarkdown

describe('useMarkdown composable', () => {
  // Reading Shiki and its grammars from the disk takes long on a busy machine. Without this step
  // the first test with a code block pays for it and exceeds its time limit.
  beforeAll(async () => {
    await (await loadUseMarkdown())().render(CODE_BLOCK)
  }, 60_000)

  beforeEach(() => {
    vi.resetModules()
    createHighlighterCore.mockClear()
  })

  it('renders block and inline Markdown', async () => {
    const { render, renderInline } = (await loadUseMarkdown())()

    expect(await render('**hello**')).toBe('<p><strong>hello</strong></p>\n')
    expect(await renderInline('**hello**')).toBe('<strong>hello</strong>')
  })

  it('shares one highlighter between all components', async () => {
    const useMarkdown = await loadUseMarkdown()

    const results = await Promise.all(
      Array.from({ length: 12 }, () => useMarkdown().render(CODE_BLOCK))
    )

    expect(new Set(results).size).toBe(1)
    expect(results[0]).toContain('class="token-keyword"')
    expect(createHighlighterCore).toHaveBeenCalledTimes(1)
  })

  it('does not start the highlighter without a code block in a supported language', async () => {
    const { render } = (await loadUseMarkdown())()

    await render('Text with `inline code`')
    expect(await render('```unknown\n<b>\n```')).toContain('<code>&lt;b&gt;\n</code>')

    expect(createHighlighterCore).not.toHaveBeenCalled()
  })

  it('shows code without colors if the highlighter fails, and tries again', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { render } = (await loadUseMarkdown())()
    await import('shiki/core')
    createHighlighterCore.mockRejectedValueOnce(new Error('Failed to load'))

    const plain = await render(`Text\n\n${CODE_BLOCK}`)
    expect(plain).toContain('<p>Text</p>')
    expect(plain).toContain('<code>const value = 42\n</code>')
    expect(warn).toHaveBeenCalledTimes(1)

    expect(await render(CODE_BLOCK)).toContain('class="token-keyword"')
  })

  it('shows only the affected code block without colors if highlighting it fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { render } = (await loadUseMarkdown())()
    const { createHighlighterCore: create } =
      await vi.importActual<typeof import('shiki/core')>('shiki/core')
    createHighlighterCore.mockImplementationOnce(async (options: Parameters<typeof create>[0]) => {
      const highlighter = await create(options)
      vi.spyOn(highlighter, 'codeToHtml').mockImplementationOnce(() => {
        throw new Error('Unsupported pattern')
      })
      return highlighter
    })

    const html = await render(`Text\n\n${CODE_BLOCK}\n\n${CODE_BLOCK}`)

    expect(html).toContain('<p>Text</p>')
    expect(html).toContain('<code>const value = 42\n</code>')
    expect(html).toContain('<span class="token-keyword">const</span>')
    expect(warn).toHaveBeenCalledTimes(1)
  })

  it('reports a renderer that cannot be loaded, and tries again', async () => {
    const path = '../../../src/utils/parsers/markdownConfig'
    const createMarkdownRenderer = vi
      .fn(() => ({ render: async () => 'rendered' }))
      .mockImplementationOnce(() => {
        throw new Error('Failed to load')
      })
    vi.doMock(path, () => ({ createMarkdownRenderer }))

    try {
      const useMarkdown = await loadUseMarkdown()

      await expect(useMarkdown().render('text')).rejects.toThrow('Failed to load')
      expect(await useMarkdown().render('text')).toBe('rendered')
      expect(await useMarkdown().render('more text')).toBe('rendered')
      expect(createMarkdownRenderer).toHaveBeenCalledTimes(2)
    } finally {
      vi.doUnmock(path)
    }
  })
})
