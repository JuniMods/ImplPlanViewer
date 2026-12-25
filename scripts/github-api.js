// GitHub Actions sets GITHUB_API_URL.
const API_BASE_URL = process.env.GITHUB_API_URL || 'https://api.github.com'
const REQUEST_TIMEOUT_MS = 30_000
const MAX_ATTEMPTS = 3
const BACKOFF_MS = 500
// GitHub asks for at least one minute if a rate-limited response names no waiting time.
const RATE_LIMIT_BACKOFF_MS = 60_000
// A primary rate limit can take up to an hour to reset. Failing is better than blocking a runner.
const MAX_WAIT_MS = 120_000

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const exponential = (baseMs, attempt) => baseMs * 2 ** (attempt - 1)

const isRateLimited = (response, message) =>
  response.status === 429 ||
  (response.status === 403 &&
    (response.headers.has('retry-after') ||
      response.headers.get('x-ratelimit-remaining') === '0' ||
      /rate limit/i.test(message)))

const getRateLimitWaitMs = (response, attempt) => {
  const retryAfterSeconds = Number.parseInt(response.headers.get('retry-after'), 10)
  if (retryAfterSeconds >= 0) {
    return retryAfterSeconds * 1000
  }

  const resetSeconds = Number.parseInt(response.headers.get('x-ratelimit-reset'), 10)
  if (response.headers.get('x-ratelimit-remaining') === '0' && resetSeconds >= 0) {
    // One extra second covers small clock differences.
    return Math.max(0, resetSeconds * 1000 - Date.now()) + 1000
  }

  return exponential(RATE_LIMIT_BACKOFF_MS, attempt)
}

const readErrorMessage = async (response) => {
  const body = await response.text()
  try {
    return JSON.parse(body).message ?? body
  } catch {
    // Gateway errors answer with a whole HTML page.
    return body.slice(0, 200)
  }
}

// `waitMs` is missing if a retry cannot help.
const describeFailure = async (response, path, attempt) => {
  const message = await readErrorMessage(response)
  const description = `GitHub API ${response.status} for ${path}: ${message}`

  if (isRateLimited(response, message)) {
    const waitMs = getRateLimitWaitMs(response, attempt)
    return waitMs > MAX_WAIT_MS
      ? {
          error: new Error(
            `${description} (rate limit lifts in ${Math.ceil(waitMs / 60_000)} min, not waiting that long)`
          ),
        }
      : { error: new Error(description), waitMs }
  }

  return {
    error: new Error(description),
    waitMs: response.status >= 500 ? exponential(BACKOFF_MS, attempt) : undefined,
  }
}

const request = async (path, { token, accept, read }) => {
  const headers = {
    Accept: accept,
    'User-Agent': 'impl-plan-viewer',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }

  for (let attempt = 1; ; attempt += 1) {
    let failure
    try {
      const response = await fetch(`${API_BASE_URL}${path}`, {
        headers,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      })
      if (response.ok) {
        return await read(response)
      }
      if (response.status === 404) {
        return null
      }
      failure = await describeFailure(response, path, attempt)
    } catch (error) {
      failure = {
        error: new Error(`GitHub request for ${path} failed: ${error.message}`, { cause: error }),
        waitMs: exponential(BACKOFF_MS, attempt),
      }
    }

    if (failure.waitMs === undefined || attempt >= MAX_ATTEMPTS) {
      throw failure.error
    }
    await delay(failure.waitMs)
  }
}

const parseJson = (text) => {
  try {
    return JSON.parse(text)
  } catch {
    // The original message quotes the response, and the workflow log is public.
    throw new Error('Response is not valid JSON')
  }
}

// Both return null for 404.
const requestJson = (path, token) =>
  request(path, {
    token,
    accept: 'application/vnd.github+json',
    read: async (response) => parseJson(await response.text()),
  })

// The default media type leaves `content` empty for files over 1 MB, the raw one does not.
const requestRawFile = (path, token) =>
  request(path, {
    token,
    accept: 'application/vnd.github.raw+json',
    read: (response) => response.text(),
  })

module.exports = {
  requestJson,
  requestRawFile,
}
