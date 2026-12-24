const test = require('node:test')
const assert = require('node:assert/strict')

const { fetchPlans, parseRepositoryInput } = require('../../scripts/fetch-plans.js')

test('parseRepositoryInput accepts string and object payloads', () => {
  assert.equal(parseRepositoryInput('JuniMods/Repo'), 'JuniMods/Repo')
  assert.equal(parseRepositoryInput({ fullName: 'JuniMods/Repo' }), 'JuniMods/Repo')
  assert.equal(parseRepositoryInput('{"repository":"JuniMods/Repo"}'), 'JuniMods/Repo')
})

const CONTENTS_URL = 'https://api.github.com/repos/JuniMods/Repo/contents'
const LISTING_URL = `${CONTENTS_URL}/implementation-plans`

const createEntry = (name, overrides = {}) => ({
  type: 'file',
  name,
  path: `implementation-plans/${name}`,
  sha: `sha-${name}`,
  size: 12,
  html_url: `https://github.com/JuniMods/Repo/blob/main/implementation-plans/${name}`,
  ...overrides,
})

// `contents` maps a file name to its raw content, or to a number for an error status.
const mockGitHub = (t, entries, contents = {}) => {
  const requests = []
  t.mock.method(globalThis, 'setTimeout', (callback) => setImmediate(callback))
  t.mock.method(globalThis, 'fetch', async (url, { headers }) => {
    requests.push({ url, accept: headers.Accept })
    if (url === LISTING_URL) {
      return entries ? Response.json(entries) : new Response('', { status: 404 })
    }

    const name = decodeURIComponent(url).replace(`${LISTING_URL}/`, '')
    const content = contents[name] ?? 404
    return typeof content === 'number'
      ? new Response('', { status: content })
      : new Response(content)
  })
  return requests
}

test('fetchPlans returns markdown plans and metadata', async (t) => {
  const requests = mockGitHub(
    t,
    [
      createEntry('001_test.md'),
      createEntry('2-implementation-plan-test.md'),
      createEntry('auth_plan.md'),
      createEntry('TEMPLATE.md'),
      createEntry('notes.txt'),
      createEntry('003_folder.md', { type: 'dir' }),
    ],
    {
      '001_test.md': '# Implementation Plan: Tést',
      '2-implementation-plan-test.md': '# Two',
      'auth_plan.md': '# Three',
    }
  )

  const result = await fetchPlans('JuniMods/Repo')

  assert.equal(result.repository, 'JuniMods/Repo')
  assert.deepEqual(
    result.files.map((file) => file.name),
    ['001_test.md', '2-implementation-plan-test.md', 'auth_plan.md']
  )
  assert.equal(result.files[0].content, '# Implementation Plan: Tést')
  assert.match(result.files[0].htmlUrl, /blob\/main\/implementation-plans\/001_test\.md$/)
  assert.deepEqual(result.metadata, { foundCount: 3, fileCount: 3, totalBytes: 36 })
  assert.deepEqual(result.validation, {
    errors: [],
    warnings: ['implementation-plans/auth_plan.md: File name does not start with a plan number'],
  })
  assert.equal(requests.length, 4)
  // Only this media type also delivers files over 1 MB.
  assert.equal(requests[1].accept, 'application/vnd.github.raw+json')
})

test('fetchPlans keeps files with identical content apart', async (t) => {
  mockGitHub(
    t,
    [createEntry('001_a.md', { sha: 'same' }), createEntry('002_b.md', { sha: 'same' })],
    { '001_a.md': '# Copy', '002_b.md': '# Copy' }
  )

  const { files } = await fetchPlans('JuniMods/Repo')

  assert.deepEqual(
    files.map((file) => [file.name, file.path, file.htmlUrl.split('/').pop()]),
    [
      ['001_a.md', 'implementation-plans/001_a.md', '001_a.md'],
      ['002_b.md', 'implementation-plans/002_b.md', '002_b.md'],
    ]
  )
})

test('fetchPlans reports files it cannot use and keeps the others', async (t) => {
  mockGitHub(
    t,
    [createEntry('001_binary.md'), createEntry('002_gone.md'), createEntry('003_ok.md')],
    { '001_binary.md': '\u0000\u0001', '003_ok.md': '# Fine' }
  )

  const result = await fetchPlans('JuniMods/Repo')

  assert.deepEqual(
    result.files.map((file) => file.name),
    ['003_ok.md']
  )
  assert.equal(result.metadata.foundCount, 3)
  assert.deepEqual(result.validation.errors, [
    'implementation-plans/001_binary.md: Binary file',
    'implementation-plans/002_gone.md: File not found',
  ])
})

test('fetchPlans warns if the directory contains no plan files', async (t) => {
  for (const [entries, warning] of [
    [[createEntry('TEMPLATE.md')], 'implementation-plans: No plan files found'],
    [
      [createEntry('done', { type: 'dir' }), createEntry('open', { type: 'dir' })],
      'implementation-plans: No plan files found. Subfolders are not read: done, open',
    ],
  ]) {
    mockGitHub(t, entries)
    const result = await fetchPlans('JuniMods/Repo')
    t.mock.restoreAll()

    assert.deepEqual(result.files, [])
    assert.deepEqual(result.validation, { errors: [], warnings: [warning] })
  }
})

test('fetchPlans neither requests nor mentions excluded plans', async (t) => {
  const kept = ['112_kept.md', '120-implementation-plan-kept.md', '1_kept.md', 'kept_12.md']
  const requests = mockGitHub(
    t,
    [...['012_secret.md', '12-implementation-plan-secret.md', '0015-secret.markdown'], ...kept]
      .map((name) => createEntry(name))
      .concat(createEntry('12_secret', { type: 'dir' })),
    Object.fromEntries(kept.map((name) => [name, '# Kept']))
  )

  const result = await fetchPlans('JuniMods/Repo', { excludePlans: 'junimods/REPO:12,15,99' })

  assert.deepEqual(
    result.files.map((file) => file.name),
    kept
  )
  assert.equal(result.metadata.foundCount, kept.length)
  assert.doesNotMatch(JSON.stringify([result, requests]), /secret/)
})

test('fetchPlans treats a repository with only excluded plans like an empty one', async (t) => {
  mockGitHub(t, [createEntry('012_secret.md'), createEntry('012_secret', { type: 'dir' })])

  const result = await fetchPlans('JuniMods/Repo', { excludePlans: 'JuniMods/Repo:12' })

  assert.deepEqual(result.files, [])
  assert.deepEqual(result.metadata, { foundCount: 0, fileCount: 0, totalBytes: 0 })
  assert.deepEqual(result.validation, {
    errors: [],
    warnings: ['implementation-plans: No plan files found'],
  })
})

test('fetchPlans sends no request if the excluded plans are invalid', async (t) => {
  const requests = mockGitHub(t, [createEntry('012_secret.md')])
  await assert.rejects(
    fetchPlans('JuniMods/Repo', { excludePlans: 'JuniMods/Repo:x' }),
    /EXCLUDE_PLANS is invalid/
  )
  assert.equal(requests.length, 0)
})

test('fetchPlans fails if the directory is gone', async (t) => {
  mockGitHub(t, null)
  await assert.rejects(fetchPlans('JuniMods/Repo'), /not found or not accessible/)
})

test('fetchPlans fails when a file cannot be loaded', async (t) => {
  mockGitHub(t, [createEntry('001_a.md')], { '001_a.md': 500 })
  await assert.rejects(fetchPlans('JuniMods/Repo'), /GitHub API 500/)
})
