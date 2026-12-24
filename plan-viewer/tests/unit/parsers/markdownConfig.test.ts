import { describe, expect, it } from 'vitest'

import { createMarkdownRenderer } from '../../../src/utils/parsers/markdownConfig'

describe('createMarkdownRenderer', () => {
  it('configures markdown-it task lists and custom renderers', async () => {
    const renderer = await createMarkdownRenderer()

    const html = renderer.render(
      [
        '- [x] Done item',
        '',
        '[Documentation](https://example.com)',
        '',
        '![Screenshot](data:image/png;base64,AAAA)',
        '',
        'Use `inline` code.',
      ].join('\n')
    )

    expect(html).toContain('task-list-item-checkbox')
    expect(html).toContain('target="_blank"')
    expect(html).toContain('rel="noopener noreferrer"')
    expect(html).toContain('loading="lazy"')
    expect(html).toContain('decoding="async"')
    expect(html).toContain('<code class="inline-code">inline</code>')

    renderer.dispose()
  })

  it('renders fenced code blocks with syntax highlighting', async () => {
    const renderer = await createMarkdownRenderer()

    const html = renderer.render(['```ts', 'const value = 42', '```'].join('\n'))

    expect(html).toContain('class="shiki')
    expect(html).toContain('const')
    expect(html).toContain('value')

    renderer.dispose()
  })

  it('falls back to plain text for unknown languages and validates input', async () => {
    const renderer = await createMarkdownRenderer()

    const html = renderer.render(
      ['```unknown-lang', "<script>alert('xss')</script>", '```'].join('\n')
    )

    expect(html).toContain('class="shiki')
    expect(html).not.toContain("<script>alert('xss')</script>")

    expect(() => renderer.render('ok')).not.toThrow()
    expect(() => renderer.render(42 as unknown as string)).toThrow(
      'Markdown content must be a string'
    )

    renderer.dispose()
  })

  describe('untrusted plan content', () => {
    const HTML_PAYLOAD = '<img src=x onerror="void 0"><b>raw</b>'

    it.each([
      ['open task', `- [ ] Task ${HTML_PAYLOAD}`],
      ['done task', `- [x] Task ${HTML_PAYLOAD}`],
      ['nested task', `- Item\n  - [ ] Task ${HTML_PAYLOAD}`],
      ['task closing its label', `- [ ] </label>${HTML_PAYLOAD}`],
      ['paragraph', HTML_PAYLOAD],
      ['HTML block', `<div>\n${HTML_PAYLOAD}\n</div>`],
      ['link text', `[${HTML_PAYLOAD}](https://example.com)`],
      ['image text', `![${HTML_PAYLOAD}](https://example.com/a.png)`],
      ['inline code', `\`${HTML_PAYLOAD}\``],
      ['code block', `\`\`\`ts\n${HTML_PAYLOAD}\n\`\`\``],
      ['code block language', `\`\`\`${HTML_PAYLOAD}\ncode\n\`\`\``],
      ['table', `| a |\n| - |\n| ${HTML_PAYLOAD} |`],
    ])('escapes HTML in: %s', async (_name, content) => {
      const renderer = await createMarkdownRenderer()

      for (const html of [renderer.render(content), renderer.renderInline(content)]) {
        expect(html).not.toMatch(/<(?:img|b|div)\b/u)
        expect(html).not.toMatch(/<[^>]*\sonerror=/u)
      }

      renderer.dispose()
    })

    it('escapes HTML in task items and still formats their Markdown', async () => {
      const renderer = await createMarkdownRenderer()

      const html = renderer.render('- [x] Task <i>raw</i> with **bold** text')

      expect(html).toContain(
        '<label><input class="task-list-item-checkbox" checked="" disabled="" type="checkbox"> ' +
          'Task &lt;i&gt;raw&lt;/i&gt; with <strong>bold</strong> text</label>'
      )

      renderer.dispose()
    })

    it('escapes raw HTML that a Markdown plugin adds', async () => {
      const renderer = await createMarkdownRenderer()

      renderer.markdown.core.ruler.push('raw-html', (state) => {
        const block = new state.Token('html_block', '', 0)
        block.content = '<i>raw block</i>'
        const inline = new state.Token('html_inline', '', 0)
        inline.content = '<label><i>raw inline</i></label>'
        state.tokens.push(block, inline)
      })
      const html = renderer.render('Text')

      expect(html).toContain('&lt;i&gt;raw block&lt;/i&gt;')
      expect(html).toContain('&lt;label&gt;&lt;i&gt;raw inline')
      expect(html).not.toContain('<i>')

      renderer.dispose()
    })

    it('does not create links with script URLs', async () => {
      const renderer = await createMarkdownRenderer()

      const html = renderer.render(
        [
          '[a](javascript:void0)',
          '[b](JaVaScRiPt:void0)',
          '[c](vbscript:x)',
          '<javascript:x>',
        ].join('\n\n')
      )

      expect(html).not.toContain('<a')

      renderer.dispose()
    })

    it.each([
      ['https', 'https://example.com/a.png', 'https://example.com/a.png'],
      ['http', 'http://example.com/a.png', 'http://example.com/a.png'],
      ['protocol-relative', '//example.com/a.png', 'https://example.com/a.png'],
    ])('links to external images instead of loading them: %s', async (_name, source, href) => {
      const renderer = await createMarkdownRenderer()

      const html = renderer.render(`![Diagram](${source})`)

      expect(html).toBe(
        `<p><a href="${href}" target="_blank" rel="noopener noreferrer">Image: Diagram</a></p>\n`
      )

      renderer.dispose()
    })

    it('does not nest links for external images inside a link', async () => {
      const renderer = await createMarkdownRenderer()

      const html = renderer.render(
        '[![Build](https://example.com/badge.svg)](https://example.com/ci) ![](https://example.com/b.png)'
      )

      expect(html).toBe(
        '<p><a href="https://example.com/ci" target="_blank" rel="noopener noreferrer">Image: Build</a> ' +
          '<a href="https://example.com/b.png" target="_blank" rel="noopener noreferrer">Image: https://example.com/b.png</a></p>\n'
      )

      renderer.dispose()
    })

    it('shows only the text of external images without an http(s) URL', async () => {
      const renderer = await createMarkdownRenderer()

      expect(renderer.render('![Diagram](ftp://example.com/a.png)')).toBe('<p>Image: Diagram</p>\n')

      renderer.dispose()
    })
  })
})
