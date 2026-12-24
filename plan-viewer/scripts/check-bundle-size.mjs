import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { gzipSync } from 'node:zlib'

/**
 * Uncompressed limit for the scripts and styles that `index.html` loads on every page.
 * It leaves room for new features, but not for a library that only one view needs.
 */
export const MAX_INITIAL_BYTES = 250_000

const formatSize = (bytes) => `${(bytes / 1000).toFixed(1)} kB`

/** Bundled plans are part of the start size, so only builds without plan data are comparable. */
export const measureInitialBundle = async (distDirectory) => {
  const html = await readFile(resolve(distDirectory, 'index.html'), 'utf-8')
  const files = [...html.matchAll(/(?:src|href)="[^"]*\/(assets\/[^"]+\.(?:js|css))"/gu)].map(
    ([, file]) => file
  )

  if (files.length === 0) {
    throw new Error('index.html loads no scripts or styles')
  }

  return Promise.all(
    files.map(async (file) => {
      const content = await readFile(resolve(distDirectory, file))
      return { file, bytes: content.length, gzipBytes: gzipSync(content).length }
    })
  )
}

const run = async () => {
  const files = await measureInitialBundle(resolve(import.meta.dirname, '../dist'))
  const total = files.reduce((sum, { bytes }) => sum + bytes, 0)
  const gzipTotal = files.reduce((sum, { gzipBytes }) => sum + gzipBytes, 0)

  for (const { file, bytes, gzipBytes } of files) {
    console.log(`${file}: ${formatSize(bytes)}, gzip ${formatSize(gzipBytes)}`)
  }
  console.log(
    `Total: ${formatSize(total)}, gzip ${formatSize(gzipTotal)}, limit ${formatSize(MAX_INITIAL_BYTES)}`
  )

  if (total > MAX_INITIAL_BYTES) {
    console.error('The initial bundle is too large. Load what only one view needs with import().')
    process.exitCode = 1
  }
}

if (import.meta.main) {
  await run()
}
