import { copyFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'

import { contentSecurityPolicyPlugin } from './config/contentSecurityPolicy'

/**
 * GitHub Pages only knows real files and answers every other path with `404.html`.
 * As a copy of `index.html` it starts the app, so deep links and reloads reach the router.
 */
export const pagesFallbackPlugin = (): Plugin => ({
  name: 'github-pages-fallback',
  apply: 'build',
  async writeBundle({ dir = 'dist' }) {
    await copyFile(join(dir, 'index.html'), join(dir, '404.html'))
  },
})

const shouldAnalyzeBundle = process.env.BUNDLE_ANALYZE === 'true'
const require = createRequire(import.meta.url)
const resolveAnalyzePlugin = (): Plugin | null => {
  if (!shouldAnalyzeBundle) {
    return null
  }

  try {
    const { visualizer } = require('rollup-plugin-visualizer') as {
      visualizer: (options: Record<string, unknown>) => Plugin
    }
    return visualizer({
      filename: 'dist/bundle-analysis.html',
      gzipSize: true,
      brotliSize: true,
      open: false,
    })
  } catch {
    console.warn('Bundle analysis requested but rollup-plugin-visualizer is not installed.')
    return null
  }
}

// https://vite.dev/config/
export default defineConfig({
  base: '/ImplPlanViewer/',
  // Everything listed here ends up in the public bundle, so only name non-secret variables.
  envPrefix: ['VITE_ANALYTICS_ENABLED', 'VITE_ANALYTICS_MEASUREMENT_ID'],
  plugins: [
    vue(),
    contentSecurityPolicyPlugin(),
    pagesFallbackPlugin(),
    resolveAnalyzePlugin(),
  ].filter((plugin): plugin is Plugin => Boolean(plugin)),
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    minify: true,
    // Inlined fonts would delay the first paint and need `data:` in the content security policy.
    assetsInlineLimit: 0,
    rollupOptions: {
      output: {
        // Everything else is split by view and by `import()`, so pages only load what they need.
        manualChunks: (id) =>
          /\/node_modules\/(?:@vue|vue|vue-router|pinia)\//u.test(id) ? 'vue-vendor' : undefined,
      },
    },
  },
})
