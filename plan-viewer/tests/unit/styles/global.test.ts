import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

const globalCssPath = resolve(process.cwd(), 'src/assets/styles/global.css')

describe('global base styles', () => {
  it('defines reset and element-level defaults', () => {
    const css = readFileSync(globalCssPath, 'utf-8')

    expect(css).toContain('*::before')
    expect(css).toContain('box-sizing: border-box')
    expect(css).toContain('body')
    expect(css).toContain('margin: 0')
    expect(css).toContain('h1,')
    expect(css).toContain('button,')
    expect(css).toContain(':focus-visible')
    expect(css).toContain('.sr-only')
    expect(css).toContain('prefers-reduced-motion: reduce')
  })

  it('only uses custom properties defined by the stylesheets the app loads', () => {
    const entry = readFileSync(resolve(process.cwd(), 'src/main.ts'), 'utf-8')
    const loadedCss = [...entry.matchAll(/^import '\.\/(assets\/styles\/[^']+\.css)'/gm)]
      .map(([, file]) => readFileSync(resolve(process.cwd(), 'src', file), 'utf-8'))
      .join('\n')
    const defined = new Set([...loadedCss.matchAll(/(--[\w-]+)\s*:/g)].map(([, name]) => name))
    const used = [...readFileSync(globalCssPath, 'utf-8').matchAll(/var\((--[\w-]+)/g)].map(
      ([, name]) => name
    )

    expect(used).not.toEqual([])
    expect(used.filter((name) => !defined.has(name))).toEqual([])
  })
})
