import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { describe, expect, it, vi } from 'vitest'
import type { Rolldown } from 'vite'

import viteConfig, { pagesFallbackPlugin } from '../../../vite.config'

const outputOptions = viteConfig.build?.rollupOptions?.output as Rolldown.OutputOptions
const manualChunks = outputOptions.manualChunks as (id: string) => string | undefined

describe('vite bundle optimization config', () => {
  it('keeps the framework in its own chunk, because it changes less often than the app', () => {
    expect(manualChunks('/project/node_modules/vue/dist/vue.runtime.esm-bundler.js')).toBe(
      'vue-vendor'
    )
    expect(manualChunks('/project/node_modules/@vue/runtime-dom/index.js')).toBe('vue-vendor')
    expect(manualChunks('/project/node_modules/vue-router/dist/index.mjs')).toBe('vue-vendor')
    expect(manualChunks('/project/node_modules/pinia/dist/pinia.mjs')).toBe('vue-vendor')
  })

  it('does not merge other modules, so they load only where they are needed', () => {
    expect(manualChunks('/project/src/main.ts')).toBeUndefined()
    expect(manualChunks('/project/node_modules/shiki/dist/core.mjs')).toBeUndefined()
    expect(manualChunks('/project/node_modules/@shikijs/langs/dist/yaml.mjs')).toBeUndefined()
    expect(manualChunks('/project/node_modules/markdown-it/dist/index.mjs')).toBeUndefined()
    expect(manualChunks('/project/node_modules/d3/src/index.js')).toBeUndefined()
  })
})

describe('bundle analysis', () => {
  it('loads the visualizer only when it is requested', async () => {
    const loadPluginNames = async (analyze: string) => {
      vi.stubEnv('BUNDLE_ANALYZE', analyze)
      vi.resetModules()
      const { default: config } = await import('../../../vite.config')
      const plugins = await Promise.all((config.plugins ?? []).flat())
      return plugins.map((plugin) => (plugin as { name?: string }).name)
    }

    try {
      expect(await loadPluginNames('true')).toContain('visualizer')
      expect(await loadPluginNames('')).not.toContain('visualizer')
    } finally {
      vi.unstubAllEnvs()
    }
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
