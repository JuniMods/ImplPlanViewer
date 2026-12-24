import { copyFile } from 'node:fs/promises'
import { join } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'

import { contentSecurityPolicyPlugin } from './config/contentSecurityPolicy.ts'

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

const loadAnalyzePlugin = async (): Promise<Plugin> => {
  const { visualizer } = await import('rollup-plugin-visualizer')
  return visualizer({
    filename: 'dist/bundle-analysis.html',
    gzipSize: true,
    brotliSize: true,
    open: false,
  })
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
    process.env.BUNDLE_ANALYZE === 'true' && loadAnalyzePlugin(),
  ],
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
