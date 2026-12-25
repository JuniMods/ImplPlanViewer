import markdownIt, { type Env, type MarkdownIt } from 'markdown-it'
import markdownItTaskLists from 'markdown-it-task-lists'

import { isHttpUrl } from '../formatters/urls'
import { loadCodeHighlighter, type HighlightCode } from './codeHighlighter'

const LINK_TARGET = '_blank'
const LINK_REL = 'noopener noreferrer'

/** The only raw HTML that may reach the output: the static markup of the task list plugin. */
const TASK_LIST_HTML =
  /^(?:<\/?label>|<input class="task-list-item-checkbox"(?: checked="")? disabled="" type="checkbox">)$/u

/** Longer than ordinary words, so mostly paths and identifiers. */
const LONG_WORD = /(\S{18,})/u

const LOCAL_ORIGIN = 'https://viewer.invalid'

/** Returns the absolute URL if the image is hosted elsewhere, otherwise null. */
const getExternalImageUrl = (source: string): string | null => {
  try {
    const url = new URL(source, LOCAL_ORIGIN)
    return url.origin === LOCAL_ORIGIN || url.protocol === 'data:' ? null : url.href
  } catch {
    return source
  }
}

export interface MarkdownRenderer {
  markdown: MarkdownIt
  render: (content: string) => Promise<string>
  renderInline: (content: string) => string
}

interface RenderEnvironment extends Env {
  highlightCode?: HighlightCode
  isInTable?: boolean
}

const assertMarkdownInput = (content: unknown): string => {
  if (typeof content !== 'string') {
    throw new TypeError('Markdown content must be a string')
  }

  return content
}

/** The first word after the opening fence, e.g. `ts` for "```ts title=example". */
const getFenceLanguage = (info: string): string => info.trim().split(/\s+/u)[0].toLowerCase()

/** Code stays readable without colors, so a failing highlighter must not hide the whole text. */
const warnAboutMissingColors = (error: unknown): void =>
  console.warn('Showing code blocks without syntax highlighting', error)

const loadHighlighterFor = async (languages: string[]): Promise<HighlightCode | undefined> => {
  try {
    const highlightCode = await loadCodeHighlighter(languages)

    return (code, language) => {
      try {
        return highlightCode(code, language)
      } catch (error: unknown) {
        warnAboutMissingColors(error)
        return null
      }
    }
  } catch (error: unknown) {
    warnAboutMissingColors(error)
    return undefined
  }
}

export const createMarkdownRenderer = (): MarkdownRenderer => {
  const markdown = markdownIt({ html: false, linkify: true })

  // Only link addresses with a protocol. Otherwise file names like "README.md" or "//main.rs"
  // become links to foreign sites, because their endings are also country domains, and package
  // versions like "vue@3.5.47" become email addresses.
  markdown.linkify.set({ fuzzyLink: false, fuzzyEmail: false }).add('//', null)

  markdown.use(markdownItTaskLists, {
    enabled: false,
    label: true,
    // The plugin's labelAfter mode copies the raw item text into the HTML without escaping it.
    labelAfter: false,
  })

  // With html: false, raw HTML tokens can only come from plugins. Escape everything unexpected.
  const renderPluginHtml = (content: string): string =>
    TASK_LIST_HTML.test(content) ? content : markdown.utils.escapeHtml(content)
  markdown.renderer.rules.html_inline = (tokens, idx) => renderPluginHtml(tokens[idx].content)
  markdown.renderer.rules.html_block = (tokens, idx) => renderPluginHtml(tokens[idx].content)

  const defaultLinkOpen = markdown.renderer.rules.link_open
  markdown.renderer.rules.link_open = (tokens, idx, opts, env, self) => {
    tokens[idx].attrSet('target', LINK_TARGET)
    tokens[idx].attrSet('rel', LINK_REL)

    if (defaultLinkOpen) {
      return defaultLinkOpen(tokens, idx, opts, env, self)
    }

    return self.renderToken(tokens, idx, opts)
  }

  const defaultImage = markdown.renderer.rules.image
  markdown.renderer.rules.image = (tokens, idx, opts, env, self) => {
    const externalUrl = getExternalImageUrl(String(tokens[idx].attrGet('src') ?? ''))

    // Loading an external image would report every visit to its host, so only link to it.
    if (externalUrl !== null) {
      const { escapeHtml } = markdown.utils
      const altText = self.renderInlineAsText(tokens[idx].children ?? [], opts, env)
      const label = escapeHtml(`Image: ${altText.trim() || externalUrl}`)
      const linkDepth = tokens
        .slice(0, idx)
        .reduce((depth, token) => depth + (token.type.startsWith('link_') ? token.nesting : 0), 0)

      return linkDepth > 0 || !isHttpUrl(externalUrl)
        ? label
        : `<a href="${escapeHtml(externalUrl)}" target="${LINK_TARGET}" rel="${LINK_REL}">${label}</a>`
    }

    tokens[idx].attrSet('loading', 'lazy')
    tokens[idx].attrSet('decoding', 'async')

    if (defaultImage) {
      return defaultImage(tokens, idx, opts, env, self)
    }

    return self.renderToken(tokens, idx, opts)
  }

  // Paper does not scroll, so `markdown.css` lets long words in tables break there. It must not do
  // that for whole cells: then columns get so narrow that ordinary words are torn as well.
  const renderTableText = (content: string): string =>
    content
      .split(LONG_WORD)
      .map((part) => {
        const escaped = markdown.utils.escapeHtml(part)
        return LONG_WORD.test(part) ? `<span class="long-word">${escaped}</span>` : escaped
      })
      .join('')

  markdown.renderer.rules.text = (tokens, idx, _opts, env: RenderEnvironment = {}) =>
    env.isInTable
      ? renderTableText(tokens[idx].content)
      : markdown.utils.escapeHtml(tokens[idx].content)

  const defaultCodeInline = markdown.renderer.rules.code_inline
  markdown.renderer.rules.code_inline = (tokens, idx, opts, env: RenderEnvironment = {}, self) => {
    if (env.isInTable) {
      return `<code class="inline-code">${renderTableText(tokens[idx].content)}</code>`
    }

    const escaped = markdown.utils.escapeHtml(tokens[idx].content)

    if (!defaultCodeInline) {
      return `<code class="inline-code">${escaped}</code>`
    }

    const rendered = defaultCodeInline(tokens, idx, opts, env, self)

    return rendered.includes('<code')
      ? rendered.replace('<code', '<code class="inline-code"')
      : rendered
  }

  markdown.renderer.rules.fence = (tokens, idx, _opts, env?: RenderEnvironment) => {
    const { content, info } = tokens[idx]
    return (
      env?.highlightCode?.(content, getFenceLanguage(info)) ??
      `<pre class="shiki" tabindex="0"><code>${markdown.utils.escapeHtml(content)}</code></pre>`
    )
  }

  // Wide tables scroll, so the keyboard has to reach them. Not every browser does that by itself.
  markdown.renderer.rules.table_open = (_tokens, _idx, _opts, env: RenderEnvironment = {}) => {
    env.isInTable = true
    return '<section class="table-scroller" role="group" aria-label="Scrollable table" tabindex="0">\n<table>\n'
  }
  markdown.renderer.rules.table_close = (_tokens, _idx, _opts, env: RenderEnvironment = {}) => {
    env.isInTable = false
    return '</table>\n</section>\n'
  }

  // markdown-it aligns table cells with style attributes, which the content security policy blocks.
  const renderCell: NonNullable<typeof markdown.renderer.rules.th_open> = (
    tokens,
    idx,
    opts,
    _env,
    self
  ) => {
    const token = tokens[idx]
    const alignment = /text-align:(\w+)/u.exec(String(token.attrGet('style') ?? ''))?.[1]

    if (alignment) {
      token.attrs = [['class', `align-${alignment}`]]
    }

    return self.renderToken(tokens, idx, opts)
  }
  markdown.renderer.rules.th_open = renderCell
  markdown.renderer.rules.td_open = renderCell

  return {
    markdown,
    render: async (content) => {
      const env: RenderEnvironment = {}
      const tokens = markdown.parse(assertMarkdownInput(content), env)
      const languages = tokens
        .filter(({ type }) => type === 'fence')
        .map(({ info }) => getFenceLanguage(info))

      env.highlightCode = await loadHighlighterFor(languages)
      return markdown.renderer.render(tokens, markdown.options, env)
    },
    renderInline: (content) => markdown.renderInline(assertMarkdownInput(content)),
  }
}
