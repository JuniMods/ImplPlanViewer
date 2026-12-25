import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join, resolve, sep } from 'node:path'

export const BASE_PATH = '/ImplPlanViewer/'
export const DIST_DIRECTORY = resolve(import.meta.dirname, '../dist')

const CONTENT_TYPES = {
  '.css': 'text/css',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
}

const isFile = async (path) => {
  try {
    return (await stat(path)).isFile()
  } catch {
    return false
  }
}

/**
 * Serves a build like GitHub Pages: only below the base path, and unknown paths get `404.html`
 * with status 404. `vite preview` answers them with `index.html` and hides broken deep links.
 */
export const startPagesServer = async ({ root, basePath, host = '127.0.0.1', port = 0 }) => {
  const rootDirectory = resolve(root)

  const findFile = async (url) => {
    let pathname
    try {
      pathname = decodeURIComponent(new URL(url, 'http://localhost').pathname)
    } catch {
      return null
    }

    if (!pathname.startsWith(basePath)) {
      return null
    }

    const relativePath = pathname.slice(basePath.length) || 'index.html'
    const file = resolve(rootDirectory, relativePath)
    return file.startsWith(`${rootDirectory}${sep}`) && (await isFile(file)) ? file : null
  }

  const server = createServer(async (request, response) => {
    const file = await findFile(request.url ?? '/')
    // Outside the base path another site answers, so the fallback of this build must not appear.
    const fallback = (request.url ?? '').startsWith(basePath) ? join(rootDirectory, '404.html') : ''
    const body = file ?? ((await isFile(fallback)) ? fallback : null)

    response.statusCode = file ? 200 : 404
    response.setHeader('Content-Type', CONTENT_TYPES[extname(body ?? '')] ?? 'text/plain')

    if (body) {
      createReadStream(body).pipe(response)
    } else {
      response.end('404: not found')
    }
  })

  await new Promise(
    (/** @type {(value?: unknown) => void} */ resolveListening, rejectListening) => {
      server.once('error', rejectListening)
      server.listen(port, host, resolveListening)
    }
  )

  const address = /** @type {import('node:net').AddressInfo} */ (server.address())

  return {
    url: `http://${host}:${address.port}${basePath}`,
    close: () =>
      new Promise((resolveClosed) => {
        server.close(resolveClosed)
        server.closeAllConnections()
      }),
  }
}

if (import.meta.main) {
  const port = Number(process.argv[2] ?? 0)
  const { url } = await startPagesServer({ root: DIST_DIRECTORY, basePath: BASE_PATH, port })
  console.log(`Serving ${DIST_DIRECTORY} at ${url}`)
}
