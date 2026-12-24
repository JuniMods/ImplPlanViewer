import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'
import type { OutputOptions } from 'rollup'

import viteConfig, { pagesFallbackPlugin } from '../../../vite.config'

const outputOptions = viteConfig.build?.rollupOptions?.output as OutputOptions
const manualChunks = outputOptions.manualChunks as (id: string) => string | undefined

describe('vite bundle optimization config', () => {
  it('splits key dependencies into dedicated chunks', () => {
    expect(manualChunks('/project/node_modules/@shikijs/core/index.mjs')).toBe(
      'markdown-highlighter'
    )
    expect(manualChunks('/project/node_modules/markdown-it/dist/index.mjs')).toBe(
      'markdown-runtime'
    )
    expect(manualChunks('/project/node_modules/vuetify/lib/index.mjs')).toBe('ui-vendor')
    expect(manualChunks('/project/node_modules/vue-router/dist/index.mjs')).toBe('vue-vendor')
    expect(manualChunks('/project/node_modules/lodash-es/lodash.js')).toBe('vendor')
  })

  it('leaves application files untouched', () => {
    expect(manualChunks('/project/src/main.ts')).toBeUndefined()
  })
})

describe('GitHub Pages fallback', () => {
  it('writes 404.html as a copy of the built index.html', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'pages-fallback-'))

    try {
      await writeFile(join(dir, 'index.html'), '<div id="app"></div>')
      const { writeBundle } = pagesFallbackPlugin() as unknown as {
        writeBundle: (options: { dir: string }) => Promise<void>
      }
      await writeBundle({ dir })

      expect(await readFile(join(dir, '404.html'), 'utf-8')).toBe('<div id="app"></div>')
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it('is part of the production build', () => {
    const names = (viteConfig.plugins ?? [])
      .flat()
      .map((plugin) => (plugin as { name?: string }).name)

    expect(names).toContain('github-pages-fallback')
  })
})
