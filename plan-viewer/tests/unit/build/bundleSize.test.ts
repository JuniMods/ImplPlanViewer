import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { measureInitialBundle } from '../../../scripts/check-bundle-size.mjs'

describe('initial bundle size', () => {
  let dist = ''

  beforeEach(async () => {
    dist = await mkdtemp(join(tmpdir(), 'bundle-size-'))
    await mkdir(join(dist, 'assets'))
  })

  afterEach(async () => {
    await rm(dist, { recursive: true, force: true })
  })

  it('counts scripts, preloaded scripts and styles, but not lazy files', async () => {
    await writeFile(
      join(dist, 'index.html'),
      `<link rel="icon" href="/base/favicon.svg" />
       <script type="module" src="/base/assets/index.js"></script>
       <link rel="modulepreload" href="/base/assets/vendor.js">
       <link rel="stylesheet" href="/base/assets/index.css">`
    )
    await writeFile(join(dist, 'assets/index.js'), 'a'.repeat(10))
    await writeFile(join(dist, 'assets/vendor.js'), 'b'.repeat(20))
    await writeFile(join(dist, 'assets/index.css'), 'c'.repeat(30))
    await writeFile(join(dist, 'assets/lazy.js'), 'd'.repeat(40))

    const files = await measureInitialBundle(dist)

    expect(files.map(({ file, bytes }) => [file, bytes])).toEqual([
      ['assets/index.js', 10],
      ['assets/vendor.js', 20],
      ['assets/index.css', 30],
    ])
  })

  it('fails instead of reporting an empty bundle', async () => {
    await writeFile(join(dist, 'index.html'), '<div id="app"></div>')

    await expect(measureInitialBundle(dist)).rejects.toThrow('loads no scripts or styles')
  })
})
