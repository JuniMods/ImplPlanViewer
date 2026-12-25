import type { HighlighterCore, LanguageInput, ShikiTransformer } from 'shiki/core'

/** Returns the HTML of a code block, or `null` if its language is not supported. */
export type HighlightCode = (code: string, language: string) => string | null

const LANGUAGES: Record<string, { aliases: string[]; load: LanguageInput }> = {
  bash: {
    aliases: ['sh', 'shell', 'shellscript', 'zsh'],
    load: () => import('shiki/langs/bash.mjs'),
  },
  javascript: { aliases: ['js', 'cjs', 'mjs'], load: () => import('shiki/langs/javascript.mjs') },
  json: { aliases: [], load: () => import('shiki/langs/json.mjs') },
  markdown: { aliases: ['md'], load: () => import('shiki/langs/markdown.mjs') },
  typescript: { aliases: ['ts', 'cts', 'mts'], load: () => import('shiki/langs/typescript.mjs') },
  yaml: { aliases: ['yml'], load: () => import('shiki/langs/yaml.mjs') },
}

const LANGUAGE_NAMES = new Map(
  Object.entries(LANGUAGES).flatMap(([name, { aliases }]) =>
    [name, ...aliases].map((alias) => [alias, name] as const)
  )
)

const THEME = 'css-variables'
/** Longer lines stay without colors. Shiki needs seconds for them and blocks the page meanwhile. */
const MAX_LINE_LENGTH = 2000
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
    return lang
      ? highlighter.codeToHtml(code, {
          lang,
          theme: THEME,
          transformers: [useTokenClasses],
          tokenizeMaxLineLength: MAX_LINE_LENGTH,
          // By default Shiki leaves the rest of a line without colors after 500 ms. On a slow device
          // preparing the language already takes that long. The line length limits the time enough.
          tokenizeTimeLimit: 0,
        })
      : null
  }
}
