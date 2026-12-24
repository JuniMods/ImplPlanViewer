import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

// @ts-expect-error Plain JavaScript helper without type declarations.
import { startPagesServer } from '../../../scripts/pages-server.mjs'

describe('GitHub Pages like server', () => {
  let directory = ''
  let server: { url: string; close: () => Promise<void> }

  beforeAll(async () => {
    directory = await mkdtemp(join(tmpdir(), 'pages-server-'))
    await mkdir(join(directory, 'site'))
    await writeFile(join(directory, 'secret.txt'), 'outside')
    await writeFile(join(directory, 'site/index.html'), 'index')
    await writeFile(join(directory, 'site/404.html'), 'fallback')
    server = await startPagesServer({ root: join(directory, 'site'), basePath: '/Base/' })
  })

  afterAll(async () => {
    await server.close()
    await rm(directory, { recursive: true, force: true })
  })

  it.each([
    ['', 200, 'index'],
    ['owner/repo/001', 404, 'fallback'],
    ['..%2Fsecret.txt', 404, 'fallback'],
    ['%E0%A4%A', 404, 'fallback'],
    ['../other-site', 404, '404: not found'],
  ])('answers "%s" with status %i', async (path, status, body) => {
    const response = await fetch(`${server.url}${path}`)

    expect(response.status).toBe(status)
    expect(await response.text()).toBe(body)
  })
})
