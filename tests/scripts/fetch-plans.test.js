const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')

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

const createCommit = (date) => ({
  commit: { author: { date: '2020-01-01T00:00:00Z' }, committer: { date } },
})

// `contents` maps a file name to its raw content, or to a number for an error status. `commits`
// maps it to its commits, the newest first, or also to an error status.
const mockGitHub = (t, entries, contents = {}, commits = {}) => {
  const requests = []
  t.mock.method(globalThis, 'setTimeout', (callback) => setImmediate(callback))
  t.mock.method(globalThis, 'fetch', async (url, { headers }) => {
    requests.push({ url, accept: headers.Accept })
    if (url === LISTING_URL) {
      return entries ? Response.json(entries) : new Response('', { status: 404 })
    }

    const { pathname, searchParams } = new URL(url)
    if (pathname === '/repos/JuniMods/Repo/commits') {
      const list = commits[path.posix.basename(searchParams.get('path') ?? '')] ?? []
      if (typeof list === 'number') {
        return new Response('', { status: list })
      }
      const [size, page] = ['per_page', 'page'].map((name) => Number(searchParams.get(name)))
      return Response.json(list.slice((page - 1) * size, page * size))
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
  assert.deepEqual(result.files[0], {
    path: 'implementation-plans/001_test.md',
    name: '001_test.md',
    sha: 'sha-001_test.md',
    size: 12,
    content: '# Implementation Plan: Tést',
    htmlUrl: 'https://github.com/JuniMods/Repo/blob/main/implementation-plans/001_test.md',
    createdAt: undefined,
    updatedAt: undefined,
  })
  assert.deepEqual(result.metadata, { foundCount: 3, fileCount: 3, totalBytes: 36 })
  assert.deepEqual(result.validation, { errors: [], warnings: [] })
  // Listing, contents, commits
  assert.equal(requests.length, 1 + 3 + 3)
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

test('fetchPlans adds the dates of the first and last commit', async (t) => {
  const commits = {
    '001_a.md': [createCommit('2026-03-01T00:00:00Z'), createCommit('2026-01-01T00:00:00Z')],
    '002_b.md': [
      createCommit('2026-04-01T00:00:00Z'),
      ...Array(119).fill(createCommit('2026-03-15T00:00:00Z')),
      createCommit('2026-02-01T00:00:00Z'),
    ],
  }
  mockGitHub(
    t,
    ['001_a.md', '002_b.md', '003_c.md'].map((name) => createEntry(name)),
    { '001_a.md': '# A', '002_b.md': '# B', '003_c.md': '# C' },
    commits
  )

  const { files, validation } = await fetchPlans('JuniMods/Repo')

  assert.deepEqual(
    files.map(({ createdAt, updatedAt }) => [createdAt, updatedAt]),
    [
      ['2026-01-01T00:00:00Z', '2026-03-01T00:00:00Z'],
      ['2026-02-01T00:00:00Z', '2026-04-01T00:00:00Z'],
      [undefined, undefined],
    ]
  )
  assert.deepEqual(validation, { errors: [], warnings: [] })
})

test('fetchPlans keeps all plans if their dates cannot be loaded', async (t) => {
  const names = ['001_a.md', '002_b.md', '003_c.md']
  const requests = mockGitHub(
    t,
    names.map((name) => createEntry(name)),
    { '001_a.md': '# A', '002_b.md': '# B', '003_c.md': '# C' },
    { '001_a.md': [createCommit('2026-03-01T00:00:00Z')], '002_b.md': 404 }
  )

  const { files, validation } = await fetchPlans('JuniMods/Repo')

  assert.deepEqual(
    files.map(({ name, updatedAt }) => [name, updatedAt]),
    [
      ['001_a.md', '2026-03-01T00:00:00Z'],
      ['002_b.md', undefined],
      ['003_c.md', undefined],
    ]
  )
  assert.deepEqual(validation.errors, [])
  assert.equal(validation.warnings.length, 1)
  assert.match(
    validation.warnings[0],
    /^implementation-plans\/002_b\.md and later files have no dates/
  )
  assert.ok(!requests.some(({ url }) => url.includes('commits') && url.includes('003_c')))
})
