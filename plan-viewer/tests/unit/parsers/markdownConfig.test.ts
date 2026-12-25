import { describe, expect, it, vi } from 'vitest'

import { createMarkdownRenderer } from '../../../src/utils/parsers/markdownConfig'

describe('createMarkdownRenderer', () => {
  it('configures markdown-it task lists and custom renderers', async () => {
    const renderer = createMarkdownRenderer()

    const html = await renderer.render(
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
  })

  it('renders fenced code blocks with syntax highlighting', async () => {
    const renderer = createMarkdownRenderer()

    const html = await renderer.render(['```ts', 'const value = 42', '```'].join('\n'))

    expect(html).toContain('<pre class="shiki" tabindex="0">')
    expect(html).toContain('<span class="token-keyword">const</span>')
    expect(html).toContain('<span class="token-constant"> 42</span>')
  })

  it('highlights the whole line on a slow device', async () => {
    let now = 0
    vi.spyOn(Date, 'now').mockImplementation(() => (now += 1000))

    const html = await createMarkdownRenderer().render('```ts\nconst value = 42\n```')

    expect(html).toContain('<span class="token-constant"> 42</span>')
  })

  it.each(['ts', 'js', 'json', 'bash', 'sh', 'md', 'yaml', 'yml', 'TypeScript'])(
    'highlights code blocks in %s',
    async (language) => {
      const code = '[link](https://example.com)\nconst "text": true'
      const html = await createMarkdownRenderer().render(`\`\`\`${language}\n${code}\n\`\`\``)

      expect(html).toMatch(/class="token-/u)
    }
  )

  it('leaves only very long lines without colors, because they would block the page', async () => {
    const { render } = createMarkdownRenderer()
    const longLine = `const a = "${'x'.repeat(20_000)}"`

    const html = await render(`\`\`\`ts\nconst b = 1\n${longLine}\n\`\`\``)

    expect(html.match(/token-keyword">const/gu)).toHaveLength(1)
    expect(html).toContain('x'.repeat(20_000))
  })

  it('colors lines of an ordinary length completely', async () => {
    const { render } = createMarkdownRenderer()
    const line = `const a = "${'x'.repeat(480)}"`
    expect(line).toHaveLength(492)

    expect(await render(`\`\`\`ts\n${line}\n\`\`\``)).toContain('token-keyword">const')
    expect(await render(`\`\`\`ts\n${line}; let b = 1\n\`\`\``)).not.toContain('class="token-')
  })

  it.each([
    ['md', '# Title\n~~~~js\n**~~old~~** `` a`b `` _c_\n***\n____________________________'],
    ['bash', 'cat <<< "$a"\n<<<<<<< HEAD\n# ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~'],
  ])('colors ordinary runs of characters in %s', async (language, code) => {
    const html = await createMarkdownRenderer().render(`~~~~~~${language}\n${code}\n~~~~~~`)

    expect(html).toMatch(/class="token-/u)
  })

  // These need cubic time or worse. The time of the processor counts, not the one on the clock, so
  // that a busy machine makes no difference. With the limits, all lines together need a few
  // milliseconds. Without them, a single one of 1990 characters needs seconds.
  it.each([
    ['md', 1990, 'x = ', '~', '!'],
    ['md', 1990, 'x = ', '`', '!'],
    ['md', 499, '- _', '`', '!'],
    ['bash', 1990, '', '<', ']('],
    // Not a single character, so only the limit for the length helps.
    ['md', 1990, '.', '*<<\\', '&%'],
  ])('does not block the page with %s lines of %i characters: %s%s…%s', async (...parameters) => {
    const [language, length, start, unit, end] = parameters
    const { render } = createMarkdownRenderer()
    const line = `${start}${unit.repeat(length)}`.slice(0, length - end.length) + end
    const block = `~~~~~~${language}\n${`${line}\n`.repeat(3)}~~~~~~\n\n`
    await render(`~~~~~~${language}\na\n~~~~~~`)

    const before = process.cpuUsage()
    const html = await render(block.repeat(2))
    const { user, system } = process.cpuUsage(before)

    expect(html.match(/<pre class="shiki"/gu)).toHaveLength(2)
    expect((user + system) / 1000).toBeLessThan(1000)
  })

  it('never uses style attributes, which the content security policy blocks', async () => {
    const html = await createMarkdownRenderer().render(
      ['```ts', 'const value = 42', '```', '', '| a | b |', '| :-: | --: |', '| 1 | 2 |'].join('\n')
    )

    expect(html).not.toContain('style=')
    expect(html).toContain('<th class="align-center">a</th>')
    expect(html).toContain('<td class="align-right">2</td>')
  })

  it('makes tables reachable for the keyboard, because wide ones scroll', async () => {
    const html = await createMarkdownRenderer().render('| a |\n| - |\n| 1 |\n\nText')

    expect(html).toMatch(
      /^<section class="table-scroller" role="group" aria-label="Scrollable table" tabindex="0">\n<table>/u
    )
    expect(html).toMatch(/<\/table>\n<\/section>\n<p>Text<\/p>\n$/u)
  })

  it('marks only long words in tables, so that they can break on paper', async () => {
    const path = 'src/components/WindowEditor.vue'
    const html = await createMarkdownRenderer().render(
      [`| ${path} | Name |`, '| - | - |', `| Edit \`${path}\` | <b>"${path}"</b> |`, '', path].join(
        '\n'
      )
    )

    const marked = `<span class="long-word">${path}</span>`
    expect(html).toContain(`<th>${marked}</th>`)
    expect(html).toContain('<th>Name</th>')
    expect(html).toContain(`<td>Edit <code class="inline-code">${marked}</code></td>`)
    expect(html).toContain(
      `<td><span class="long-word">&lt;b&gt;&quot;${path}&quot;&lt;/b&gt;</span></td>`
    )
    expect(html).toContain(`<p>${path}</p>`)
  })

  it('falls back to plain text for unknown languages and validates input', async () => {
    const renderer = createMarkdownRenderer()

    const html = await renderer.render(
      ['```unknown-lang', "<script>alert('xss')</script>", '```'].join('\n')
    )

    expect(html).toContain('class="shiki')
    expect(html).not.toContain("<script>alert('xss')</script>")

    await expect(renderer.render(42 as unknown as string)).rejects.toThrow(
      'Markdown content must be a string'
    )
  })

  it.each([
    'README.md',
    'setup.py',
    'src/main.rs',
    '//main.rs',
    'www.example.com',
    'vue@3.5.47',
    'actions/checkout@v4.2.1',
    'eslint@10.x',
    'vite@next.js',
    'team@example.com',
  ])('does not turn text without a protocol into a link: %s', async (text) => {
    const renderer = createMarkdownRenderer()

    expect(renderer.renderInline(`Update ${text} first`)).toBe(`Update ${text} first`)
    expect(await renderer.render(`Update ${text} first`)).toBe(`<p>Update ${text} first</p>\n`)
  })

  it.each(['https://example.com/docs/README.md?a=1', 'http://example.com'])(
    'links written-out addresses: %s',
    async (url) => {
      const renderer = createMarkdownRenderer()
      const link = `See <a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>.`

      expect(renderer.renderInline(`See ${url}.`)).toBe(link)
      expect(await renderer.render(`See ${url}.`)).toBe(`<p>${link}</p>\n`)
    }
  )

  it.each([
    ['autolink', '<team@example.com>', 'team@example.com'],
    ['Markdown link', '[the team](mailto:team@example.com)', 'the team'],
    ['written-out address', 'mailto:team@example.com', 'mailto:team@example.com'],
  ])('links explicit email addresses: %s', async (_name, content, label) => {
    const renderer = createMarkdownRenderer()
    const link = `Ask <a href="mailto:team@example.com" target="_blank" rel="noopener noreferrer">${label}</a>`

    expect(renderer.renderInline(`Ask ${content}`)).toBe(link)
    expect(await renderer.render(`Ask ${content}`)).toBe(`<p>${link}</p>\n`)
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
      const renderer = createMarkdownRenderer()

      for (const html of [await renderer.render(content), renderer.renderInline(content)]) {
        expect(html).not.toMatch(/<(?:img|b|div)\b/u)
        expect(html).not.toMatch(/<[^>]*\sonerror=/u)
      }
    })

    it('escapes HTML in task items and still formats their Markdown', async () => {
      const renderer = createMarkdownRenderer()

      const html = await renderer.render('- [x] Task <i>raw</i> with **bold** text')

      expect(html).toContain(
        '<label><input class="task-list-item-checkbox" checked="" disabled="" type="checkbox"> ' +
          'Task &lt;i&gt;raw&lt;/i&gt; with <strong>bold</strong> text</label>'
      )
    })

    it('escapes raw HTML that a Markdown plugin adds', async () => {
      const renderer = createMarkdownRenderer()

      renderer.markdown.core.ruler.push('raw-html', (state) => {
        const block = new state.Token('html_block', '', 0)
        block.content = '<i>raw block</i>'
        const inline = new state.Token('html_inline', '', 0)
        inline.content = '<label><i>raw inline</i></label>'
        state.tokens.push(block, inline)
      })
      const html = await renderer.render('Text')

      expect(html).toContain('&lt;i&gt;raw block&lt;/i&gt;')
      expect(html).toContain('&lt;label&gt;&lt;i&gt;raw inline')
      expect(html).not.toContain('<i>')
    })

    it('does not create links with script URLs', async () => {
      const renderer = createMarkdownRenderer()

      const html = await renderer.render(
        [
          '[a](javascript:void0)',
          '[b](JaVaScRiPt:void0)',
          '[c](vbscript:x)',
          '<javascript:x>',
        ].join('\n\n')
      )

      expect(html).not.toContain('<a')
    })

    it.each([
      ['https', 'https://example.com/a.png', 'https://example.com/a.png'],
      ['http', 'http://example.com/a.png', 'http://example.com/a.png'],
      ['protocol-relative', '//example.com/a.png', 'https://example.com/a.png'],
    ])('links to external images instead of loading them: %s', async (_name, source, href) => {
      const renderer = createMarkdownRenderer()

      const html = await renderer.render(`![Diagram](${source})`)

      expect(html).toBe(
        `<p><a href="${href}" target="_blank" rel="noopener noreferrer">Image: Diagram</a></p>\n`
      )
    })

    it('does not nest links for external images inside a link', async () => {
      const renderer = createMarkdownRenderer()

      const html = await renderer.render(
        '[![Build](https://example.com/badge.svg)](https://example.com/ci) ![](https://example.com/b.png)'
      )

      expect(html).toBe(
        '<p><a href="https://example.com/ci" target="_blank" rel="noopener noreferrer">Image: Build</a> ' +
          '<a href="https://example.com/b.png" target="_blank" rel="noopener noreferrer">Image: https://example.com/b.png</a></p>\n'
      )
    })

    it('shows only the text of external images without an http(s) URL', async () => {
      const renderer = createMarkdownRenderer()

      expect(await renderer.render('![Diagram](ftp://example.com/a.png)')).toBe(
        '<p>Image: Diagram</p>\n'
      )
    })
  })
})
