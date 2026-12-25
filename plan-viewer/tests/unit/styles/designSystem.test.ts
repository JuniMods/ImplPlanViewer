import { globSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { PlanType, Priority } from '../../../src/types'
import { getPriorityBadgeStyle, getTypeBadgeStyle } from '../../../src/utils/formatters/badge'

type Theme = 'light' | 'dark'

// Rules of DESIGN.md that no page shows as a whole. Whether the styles arrive in the browser is
// checked in tests/browser/appearance.spec.ts.
const read = (file: string): string => readFileSync(resolve(process.cwd(), file), 'utf-8')

const TOKENS_FILE = 'src/assets/styles/design-tokens.css'
const tokensCss = read(TOKENS_FILE)

const sources = globSync('src/**/*.{vue,css,ts}')
  .filter((file) => file !== TOKENS_FILE)
  .map((file) => ({ file, source: read(file) }))

const colors = new Map(
  [...tokensCss.matchAll(/(--color-[\w-]+):\s*([^;]+);/gu)].map(([, name, value]) => {
    const [light = '', dark = light] = value.match(/#[0-9a-f]{6}/gu) ?? []
    return [name, { light, dark }]
  })
)

const getLuminance = (hex: string): number => {
  const [red, green, blue] = [1, 3, 5]
    .map((start) => Number.parseInt(hex.slice(start, start + 2), 16) / 255)
    .map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4))
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

const getContrast = (foreground: string, background: string, theme: Theme): number => {
  const [lighter, darker] = [foreground, background]
    .map((name) => {
      const color = colors.get(name)
      if (!color) {
        throw new Error(`Unknown color ${name}`)
      }
      return getLuminance(color[theme])
    })
    .sort((left, right) => right - left)
  return (lighter + 0.05) / (darker + 0.05)
}

/** Lists the pairs below the limit, so a failing test names all of them. */
const findLowContrast = (foregrounds: string[], backgrounds: string[], minimum: number): string[] =>
  (['light', 'dark'] as const).flatMap((theme) =>
    foregrounds.flatMap((foreground) =>
      backgrounds
        .map((background) => ({ background, contrast: getContrast(foreground, background, theme) }))
        .filter(({ contrast }) => contrast < minimum)
        .map(
          ({ background, contrast }) =>
            `${theme}: ${foreground} on ${background} ${contrast.toFixed(2)}`
        )
    )
  )

describe('design tokens', () => {
  it('defines every custom property that the app uses', () => {
    const defined = new Set(
      [tokensCss, ...sources.map(({ source }) => source)].flatMap((source) =>
        [...source.matchAll(/(--[\w-]+)'?\s*:/gu)].map(([, name]) => name)
      )
    )
    const missing = [{ file: TOKENS_FILE, source: tokensCss }, ...sources].flatMap(
      ({ file, source }) =>
        [...source.matchAll(/var\((--[\w-]+)/gu)]
          .filter(([, name]) => !defined.has(name))
          .map(([, name]) => `${file}: ${name}`)
    )

    expect(missing).toEqual([])
  })

  it('uses every token it defines', () => {
    const usage = [tokensCss, ...sources.map(({ source }) => source)].join('\n')
    const unused = [...tokensCss.matchAll(/^ {2}(--[\w-]+):/gmu)]
      .map(([, name]) => name)
      .filter((name) => !usage.includes(`var(${name})`))

    expect(unused).toEqual([])
  })

  it('is the only place with fixed colors', () => {
    const fixedColors = sources.flatMap(({ file, source }) =>
      [...source.matchAll(/#[0-9a-f]{3,8}\b(?=[\s;,)'])|\b(?:rgba?|hsla?|color-mix)\(/giu)].map(
        ([color]) => `${file}: ${color}`
      )
    )

    expect(fixedColors).toEqual([])
  })
})

describe('component styles', () => {
  it('only use the breakpoints from DESIGN.md', () => {
    const breakpoints = sources.flatMap(({ source }) =>
      [...source.matchAll(/\((?:min|max)-width:\s*([^)]+)\)/gu)].map(([, width]) => width)
    )

    expect(new Set(breakpoints)).toEqual(new Set(['1024px', '1280px']))
  })
})

describe('color contrast', () => {
  const surfaces = ['--color-bg', '--color-surface', '--color-surface-inset']

  it('is at least 4.5:1 for text', () => {
    expect(
      findLowContrast(
        [
          '--color-text',
          '--color-text-secondary',
          '--color-text-muted',
          '--color-primary',
          '--color-primary-hover',
          '--color-primary-active',
          '--color-error',
          ...[...colors.keys()].filter((name) => name.startsWith('--color-code-')),
        ],
        surfaces,
        4.5
      )
    ).toEqual([])
    expect(
      findLowContrast(['--color-text'], ['--color-surface-hover', '--color-surface-active'], 4.5)
    ).toEqual([])
  })

  it('is at least 4.5:1 for text on filled and tinted areas', () => {
    const pairs = [...colors.keys()].filter((name) => name.startsWith('--color-on-'))

    expect(pairs).toHaveLength(7)
    expect(
      pairs.flatMap((name) => findLowContrast([name], [name.replace('-on-', '-')], 4.5))
    ).toEqual([])
  })

  it('is at least 3:1 for input borders, focus rings and graphics', () => {
    expect(
      findLowContrast(
        ['--color-border-input', '--color-primary', '--color-success', '--color-warning'],
        surfaces,
        3
      )
    ).toEqual([])
  })

  it.each([
    ...[...Object.values(PlanType), 'unknown value'].map(getTypeBadgeStyle),
    ...[...Object.values(Priority), 'unknown value'].map(getPriorityBadgeStyle),
    { label: 'Scope', color: 'plan-scope' },
  ])('is at least 4.5:1 for the badge "$label" ($color)', ({ color }) => {
    const badgeCss = read('src/components/plan/PlanBadge.vue')
    const rule = new RegExp(`\\.plan-badge--${color}(?:,[^{]*)? \\{([^}]*)\\}`, 'u').exec(
      badgeCss
    )?.[1]
    const text = /(?:^|\s)color: var\((--[\w-]+)\)/u.exec(rule ?? '')?.[1]
    const background = /background: var\((--[\w-]+)\)/u.exec(rule ?? '')?.[1]

    expect(text).toBeDefined()
    expect(findLowContrast([text!], background ? [background] : surfaces, 4.5)).toEqual([])
  })
})
