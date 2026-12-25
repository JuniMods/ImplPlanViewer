const test = require('node:test')
const assert = require('node:assert/strict')
const { inspect } = require('node:util')

const { requestJson, requestRawFile } = require('../../scripts/github-api.js')

const NOW = Date.parse('2026-01-01T00:00:00Z')

// Answers one response per request and records the waiting times in between.
const mockGitHub = (t, ...responses) => {
  const waits = []
  t.mock.method(Date, 'now', () => NOW)
  t.mock.method(globalThis, 'setTimeout', (callback, ms) => {
    waits.push(ms)
    setImmediate(callback)
  })
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => {
    const response = responses.shift()
    if (response instanceof Error) {
      throw response
    }
    return response
  })
  return { waits, fetchMock }
}

const ok = () => Response.json({ ok: true })
const failure = (status, headers = {}, message = 'nope') =>
  Response.json({ message }, { status, headers })
const inSeconds = (seconds) => String(NOW / 1000 + seconds)

for (const [name, response, expectedWait] of [
  ['a 429 with Retry-After', failure(429, { 'retry-after': '7' }), 7000],
  ['a 403 with Retry-After', failure(403, { 'retry-after': '7' }), 7000],
  [
    'an exhausted primary limit',
    failure(403, { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': inSeconds(30) }),
    31_000,
  ],
  [
    'a secondary limit without a waiting time',
    failure(403, {}, 'You have exceeded a secondary rate limit'),
    60_000,
  ],
  ['a server error', failure(502), 500],
  ['a network error', new TypeError('fetch failed'), 500],
]) {
  test(`waits and retries after ${name}`, async (t) => {
    const { waits } = mockGitHub(t, response, ok())

    assert.deepEqual(await requestJson('/x'), { ok: true })
    assert.deepEqual(waits, [expectedWait])
  })
}

test('does not wait for a rate limit that lifts much later', async (t) => {
  const { waits, fetchMock } = mockGitHub(
    t,
    failure(403, { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': inSeconds(1800) })
  )

  await assert.rejects(
    requestJson('/x'),
    /GitHub API 403 for \/x: nope \(rate limit lifts in 31 min/
  )
  assert.deepEqual(waits, [])
  assert.equal(fetchMock.mock.callCount(), 1)
})

for (const status of [401, 403, 422]) {
  test(`does not repeat a request that GitHub rejects with ${status}`, async (t) => {
    const { fetchMock } = mockGitHub(t, failure(status))

    await assert.rejects(requestJson('/x'), new RegExp(`GitHub API ${status}`))
    assert.equal(fetchMock.mock.callCount(), 1)
  })
}

test('gives up after three attempts', async (t) => {
  const { waits } = mockGitHub(t, failure(500), failure(500), failure(500))

  await assert.rejects(requestJson('/x'), /GitHub API 500/)
  assert.deepEqual(waits, [500, 1000])
})

test('does not quote a damaged response', async (t) => {
  const damaged = () => new Response('[{"name":"012_secret.md"},]')
  mockGitHub(t, damaged(), damaged(), damaged())

  await assert.rejects(requestJson('/x'), (/** @type {Error} */ error) => {
    assert.equal(error.message, 'GitHub request for /x failed: Response is not valid JSON')
    assert.doesNotMatch(inspect(error), /secret/)
    return true
  })
})

test('identifies itself and sends the token only if there is one', async (t) => {
  const { fetchMock } = mockGitHub(t, ok(), new Response('# Plan'))

  await requestJson('/x', 'secret-token')
  assert.equal(await requestRawFile('/y'), '# Plan')

  assert.deepEqual(
    fetchMock.mock.calls.map((call) => [call.arguments[0], call.arguments[1].headers]),
    [
      [
        'https://api.github.com/x',
        {
          Accept: 'application/vnd.github+json',
          'User-Agent': 'impl-plan-viewer',
          Authorization: 'Bearer secret-token',
        },
      ],
      [
        'https://api.github.com/y',
        // Only this media type also delivers files over 1 MB.
        { Accept: 'application/vnd.github.raw+json', 'User-Agent': 'impl-plan-viewer' },
      ],
    ]
  )
})

test('returns null for 404 and limits the duration of a request', async (t) => {
  const { fetchMock } = mockGitHub(t, failure(404))
  const timeout = t.mock.method(AbortSignal, 'timeout')

  assert.equal(await requestJson('/x'), null)
  assert.deepEqual(timeout.mock.calls[0].arguments, [30_000])
  assert.equal(fetchMock.mock.calls[0].arguments[1].signal, timeout.mock.calls[0].result)
})
