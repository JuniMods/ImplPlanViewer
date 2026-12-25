import type { HighlighterCore, LanguageInput, ShikiTransformer } from 'shiki/core'

/** Returns the HTML of a code block, or `null` if the block stays without colors. */
export type HighlightCode = (code: string, language: string) => string | null

interface Language {
  aliases: string[]
  load: LanguageInput
  /**
   * Runs of characters that take the grammar cubic time or worse. No time limit helps, because
   * a single regular expression needs all of it. A block with such a run stays without colors.
   */
  slowRun?: RegExp
}

const LANGUAGES: Record<string, Language> = {
  bash: {
    aliases: ['sh', 'shell', 'shellscript', 'zsh'],
    slowRun: /<{20}/u,
    load: () => import('shiki/langs/bash.mjs'),
  },
  javascript: { aliases: ['js', 'cjs', 'mjs'], load: () => import('shiki/langs/javascript.mjs') },
  json: { aliases: [], load: () => import('shiki/langs/json.mjs') },
  markdown: {
    aliases: ['md'],
    // `<` because of Bash inside Markdown.
    slowRun: /[`~<][`~<*_]{19}/u,
    load: () => import('shiki/langs/markdown.mjs'),
  },
  typescript: { aliases: ['ts', 'cts', 'mts'], load: () => import('shiki/langs/typescript.mjs') },
  yaml: { aliases: ['yml'], load: () => import('shiki/langs/yaml.mjs') },
}

const LANGUAGE_NAMES = new Map(
  Object.entries(LANGUAGES).flatMap(([name, { aliases }]) =>
    [name, ...aliases].map((alias) => [alias, name] as const)
  )
)

const THEME = 'css-variables'
/**
 * Lines of this length and above stay without colors, because Shiki blocks the page meanwhile.
 * Shorter lines need at most about 25 ms each, whatever they contain. Twice the length can take
 * eight times as long.
 */
const MAX_LINE_LENGTH = 500
const TOKEN_VARIABLE = /--shiki-token-([a-z-]+)/u

/**
 * Turns Shiki's style attributes into classes. This way the colors come from the design tokens,
 * and the content security policy does not have to allow inline styles.
 */
const useTokenClasses: ShikiTransformer = {
  pre(node) {
    // Wide code scrolls, so the keyboard has to reach it.
    node.properties = { class: 'shiki', tabindex: '0' }
  },
  span(node) {
    const token = TOKEN_VARIABLE.exec(String(node.properties.style ?? ''))?.[1]
    node.properties = token ? { class: `token-${token}` } : {}
  },
}

let sharedHighlighter: Promise<HighlighterCore> | null = null

const loadHighlighter = (): Promise<HighlighterCore> => {
  sharedHighlighter ??= Promise.all([
    import('shiki/core'),
    // Needs no WebAssembly, unlike Shiki's default engine.
    import('shiki/engine/javascript'),
  ])
    .then(([{ createCssVariablesTheme, createHighlighterCore }, { createJavaScriptRegexEngine }]) =>
      createHighlighterCore({
        themes: [createCssVariablesTheme({ name: THEME })],
        langs: [],
        engine: createJavaScriptRegexEngine(),
      })
    )
    .catch((error: unknown) => {
      // The next code block tries again.
      sharedHighlighter = null
      throw error
    })

  return sharedHighlighter
}

/** Loads Shiki and the given languages. Without a supported language it loads nothing. */
export const loadCodeHighlighter = async (languages: string[]): Promise<HighlightCode> => {
  const names = new Set(languages.flatMap((language) => LANGUAGE_NAMES.get(language) ?? []))

  if (names.size === 0) {
    return () => null
  }

  const highlighter = await loadHighlighter()
  await highlighter.loadLanguage(...[...names].map((name) => LANGUAGES[name].load))

  return (code, language) => {
    const lang = LANGUAGE_NAMES.get(language)
    return lang && !LANGUAGES[lang].slowRun?.test(code)
      ? highlighter.codeToHtml(code, {
          lang,
          theme: THEME,
          transformers: [useTokenClasses],
          tokenizeMaxLineLength: MAX_LINE_LENGTH,
          // By default Shiki leaves the rest of a line without colors after 500 ms. On a slow device
          // preparing the language already takes that long. The limits above keep every line short.
          tokenizeTimeLimit: 0,
        })
      : null
  }
}
