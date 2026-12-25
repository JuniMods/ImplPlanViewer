import { readFileSync } from 'node:fs'

import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { describe, expect, it } from 'vitest'

import LoadingSkeleton from '../../../src/components/common/LoadingSkeleton.vue'

const normalize = (html: string): string => html.replace(/<!--.*?-->/gsu, '').replace(/\s+/gu, '')

const indexHtml = readFileSync('index.html', 'utf8')

describe('LoadingSkeleton', () => {
  it('says that something loads and offers a reload', async () => {
    const html = await renderToString(createSSRApp(LoadingSkeleton))

    expect(html).toContain('role="status"')
    expect(html).toContain('Loading…')
    expect(html).toContain('<a href="">Reload the page</a>')
  })

  it('looks the same before the app has started', async () => {
    const html = await renderToString(createSSRApp(LoadingSkeleton))

    expect(normalize(indexHtml)).toContain(normalize(html))
  })

  it('names the app in the first title and without scripts', () => {
    expect(indexHtml).toContain('<title>Implementation Plan Viewer</title>')
    expect(indexHtml).toMatch(/<noscript>[^<]*needs JavaScript/u)
  })
})
