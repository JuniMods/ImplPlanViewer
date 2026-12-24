const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawnSync } = require('node:child_process')

const { discoverRepositories, parseCsv } = require('../../scripts/discover-repositories.js')

const API = 'https://api.github.com'
const ORG_LIST_URL = `${API}/orgs/JuniMods/repos?type=all&per_page=100&page=1`
const TOPIC_SEARCH_URL = `${API}/search/repositories?q=topic%3Aimpl-plan-viewer%20org%3AJuniMods%20archived%3Afalse&per_page=100&page=1`
const PLANS = [{ type: 'file' }]

const plansUrl = (fullName) => `${API}/repos/${fullName}/contents/implementation-plans`

const createRepository = (fullName, overrides = {}) => ({
  id: fullName.length,
  name: fullName.split('/')[1],
  full_name: fullName,
  description: null,
  html_url: `https://github.com/${fullName}`,
  default_branch: 'main',
  private: false,
  visibility: 'public',
  archived: false,
  disabled: false,
  topics: [],
  pushed_at: '2026-01-02T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  ...overrides,
})

const createPrivateRepository = (fullName, overrides = {}) =>
  createRepository(fullName, { private: true, visibility: 'private', ...overrides })

// Routes map a URL to a JSON payload, or to a number for an error status. Unknown URLs answer 404.
const mockGitHub = (t, routes) => {
  const requests = []
  t.mock.method(globalThis, 'setTimeout', (callback) => setImmediate(callback))
  t.mock.method(globalThis, 'fetch', async (url) => {
    requests.push(url)
    const route = routes[url] ?? 404
    const status = typeof route === 'number' ? route : 200
    return {
      ok: status === 200,
      status,
      json: async () => route,
      text: async () => `status ${status}`,
    }
  })
  return requests
}

const discover = (options = {}) =>
  discoverRepositories({
    token: '',
    discoveryMode: 'org',
    org: 'JuniMods',
    topic: 'impl-plan-viewer',
    includeRepos: [],
    excludeRepos: [],
    allowPrivateRepos: [],
    ...options,
  })

const namesOf = (result) => result.repositories.map((repository) => repository.fullName)

test('parseCsv trims and removes empty values', () => {
  assert.deepEqual(parseCsv('a, b ,,c'), ['a', 'b', 'c'])
})

test('discovers repositories in topic mode and keeps only repos with plans', async (t) => {
  const requests = mockGitHub(t, {
    [TOPIC_SEARCH_URL]: {
      items: [createRepository('JuniMods/Alpha'), createRepository('JuniMods/Beta')],
    },
    [plansUrl('JuniMods/Alpha')]: PLANS,
  })

  const result = await discover({ discoveryMode: 'topic' })

  assert.equal(result.count, 1)
  assert.deepEqual(namesOf(result), ['JuniMods/Alpha'])
  assert.equal(requests.length, 3)
})

test('topic mode ignores repositories of other owners', async (t) => {
  const requests = mockGitHub(t, {
    [TOPIC_SEARCH_URL]: {
      items: [createRepository('Stranger/Evil'), createRepository('JuniMods/Alpha')],
    },
    [plansUrl('Stranger/Evil')]: PLANS,
    [plansUrl('JuniMods/Alpha')]: PLANS,
  })

  assert.deepEqual(namesOf(await discover({ discoveryMode: 'topic' })), ['JuniMods/Alpha'])
  assert.ok(!requests.includes(plansUrl('Stranger/Evil')))
})

test('topic mode fails on incomplete search results', async (t) => {
  mockGitHub(t, {
    [TOPIC_SEARCH_URL]: { incomplete_results: true, items: [createRepository('JuniMods/Alpha')] },
    [plansUrl('JuniMods/Alpha')]: PLANS,
  })

  await assert.rejects(discover({ discoveryMode: 'topic' }), /incomplete/)
})

for (const discoveryMode of ['topic', 'org']) {
  test(`${discoveryMode} mode requires an organization`, async (t) => {
    const requests = mockGitHub(t, {})

    await assert.rejects(discover({ discoveryMode, org: '' }), /GITHUB_ORG is required/)
    assert.equal(requests.length, 0)
  })
}

test('applies include and exclude filters before checking plans directory', async (t) => {
  const requests = mockGitHub(t, {
    [ORG_LIST_URL]: [
      createRepository('JuniMods/Alpha'),
      createRepository('JuniMods/Beta'),
      createRepository('JuniMods/Gamma'),
    ],
    [plansUrl('JuniMods/Alpha')]: PLANS,
    [plansUrl('JuniMods/Beta')]: PLANS,
    [plansUrl('JuniMods/Gamma')]: PLANS,
  })

  const result = await discover({
    includeRepos: ['junimods/alpha', 'JuniMods/Gamma'],
    excludeRepos: ['beta'],
  })

  assert.deepEqual(namesOf(result), ['JuniMods/Alpha', 'JuniMods/Gamma'])
  assert.ok(!requests.includes(plansUrl('JuniMods/Beta')))
})

test('fails when an include entry matches no publishable repository', async (t) => {
  mockGitHub(t, {
    [ORG_LIST_URL]: [createRepository('JuniMods/Alpha')],
    [plansUrl('JuniMods/Alpha')]: PLANS,
  })

  await assert.rejects(discover({ includeRepos: ['Alpha', 'Alhpa'] }), /INCLUDE_REPOS.*Alhpa/)
})

test('skips archived repositories in org mode', async (t) => {
  mockGitHub(t, {
    [ORG_LIST_URL]: [
      createRepository('JuniMods/Alpha'),
      createRepository('JuniMods/Old', { archived: true }),
    ],
    [plansUrl('JuniMods/Alpha')]: PLANS,
    [plansUrl('JuniMods/Old')]: PLANS,
  })

  assert.deepEqual(namesOf(await discover()), ['JuniMods/Alpha'])
})

test('publishes private repositories only when they are approved', async (t) => {
  const warn = t.mock.method(console, 'warn', () => {})
  const requests = mockGitHub(t, {
    [ORG_LIST_URL]: [
      createPrivateRepository('JuniMods/Approved'),
      createPrivateRepository('JuniMods/Secret'),
      createRepository('JuniMods/Unknown', { private: undefined, visibility: undefined }),
      createRepository('JuniMods/Contradictory', { visibility: 'internal' }),
      createRepository('JuniMods/Alpha'),
    ],
    [plansUrl('JuniMods/Approved')]: PLANS,
    [plansUrl('JuniMods/Secret')]: PLANS,
    [plansUrl('JuniMods/Unknown')]: PLANS,
    [plansUrl('JuniMods/Contradictory')]: PLANS,
    [plansUrl('JuniMods/Alpha')]: PLANS,
  })

  const result = await discover({ allowPrivateRepos: ['junimods/approved'] })

  assert.deepEqual(namesOf(result), ['JuniMods/Approved', 'JuniMods/Alpha'])
  assert.equal(result.repositories[0].private, true)
  assert.equal(requests.length, 3)
  assert.equal(warn.mock.callCount(), 1)
  assert.doesNotMatch(String(warn.mock.calls[0].arguments), /Secret|Unknown|Contradictory/)
})

test('including a private repository does not approve it', async (t) => {
  t.mock.method(console, 'warn', () => {})
  mockGitHub(t, {
    [ORG_LIST_URL]: [createPrivateRepository('JuniMods/Secret')],
    [plansUrl('JuniMods/Secret')]: PLANS,
  })

  await assert.rejects(discover({ includeRepos: ['JuniMods/Secret'] }), /INCLUDE_REPOS/)
})

test('excluding wins over approving', async (t) => {
  mockGitHub(t, {
    [ORG_LIST_URL]: [
      createPrivateRepository('JuniMods/Approved'),
      createRepository('JuniMods/Alpha'),
    ],
    [plansUrl('JuniMods/Approved')]: PLANS,
    [plansUrl('JuniMods/Alpha')]: PLANS,
  })

  const result = await discover({
    allowPrivateRepos: ['JuniMods/Approved'],
    excludeRepos: ['JuniMods/Approved'],
  })

  assert.deepEqual(namesOf(result), ['JuniMods/Alpha'])
})

test('rejects approvals that are not a full repository name', async (t) => {
  mockGitHub(t, {})

  for (const entry of ['Approved', 'JuniMods/*', '*']) {
    await assert.rejects(discover({ allowPrivateRepos: [entry] }), /owner\/name/)
  }
})

test('fails when an approved repository is not visible to the token', async (t) => {
  mockGitHub(t, {
    [ORG_LIST_URL]: [createRepository('JuniMods/Alpha')],
    [plansUrl('JuniMods/Alpha')]: PLANS,
  })

  await assert.rejects(
    discover({ allowPrivateRepos: ['JuniMods/Approved'] }),
    /JuniMods\/Approved is not accessible/
  )
})

test('fails without naming the new repository when an approved repository was renamed', async (t) => {
  t.mock.method(console, 'warn', () => {})
  const renamed = createPrivateRepository('JuniMods/NewSecretName')
  mockGitHub(t, {
    [ORG_LIST_URL]: [renamed, createRepository('JuniMods/Alpha')],
    [`${API}/repos/JuniMods/Approved`]: renamed,
    [plansUrl('JuniMods/Alpha')]: PLANS,
  })

  await assert.rejects(discover({ allowPrivateRepos: ['JuniMods/Approved'] }), (error) => {
    assert.match(error.message, /JuniMods\/Approved is not accessible/)
    assert.doesNotMatch(error.message, /NewSecretName/)
    return true
  })
})

test('topic mode skips an approved repository without the topic', async (t) => {
  mockGitHub(t, {
    [TOPIC_SEARCH_URL]: { items: [createRepository('JuniMods/Alpha')] },
    [`${API}/repos/JuniMods/Approved`]: createPrivateRepository('JuniMods/Approved'),
    [plansUrl('JuniMods/Alpha')]: PLANS,
  })

  const result = await discover({
    discoveryMode: 'topic',
    allowPrivateRepos: ['JuniMods/Approved'],
  })

  assert.deepEqual(namesOf(result), ['JuniMods/Alpha'])
})

test('ignores approvals for other owners', async (t) => {
  mockGitHub(t, {
    [ORG_LIST_URL]: [createRepository('JuniMods/Alpha')],
    [plansUrl('JuniMods/Alpha')]: PLANS,
  })

  const result = await discover({ allowPrivateRepos: ['Other/Approved'] })

  assert.deepEqual(namesOf(result), ['JuniMods/Alpha'])
})

for (const status of [401, 403, 404, 429, 500]) {
  test(`fails when listing the organization answers ${status}`, async (t) => {
    mockGitHub(t, { [ORG_LIST_URL]: status })

    await assert.rejects(discover())
  })
}

for (const status of [401, 403, 429, 500]) {
  test(`fails when checking a single plan directory answers ${status}`, async (t) => {
    mockGitHub(t, {
      [ORG_LIST_URL]: [createRepository('JuniMods/Alpha'), createRepository('JuniMods/Beta')],
      [plansUrl('JuniMods/Alpha')]: PLANS,
      [plansUrl('JuniMods/Beta')]: status,
    })

    await assert.rejects(discover(), new RegExp(`GitHub API ${status}`))
  })
}

test('fails when no repository has plans', async (t) => {
  mockGitHub(t, { [ORG_LIST_URL]: [createRepository('JuniMods/Alpha')] })

  await assert.rejects(discover(), /No publishable repository/)
})

test('uses the last push as update date', async (t) => {
  mockGitHub(t, {
    [ORG_LIST_URL]: [
      createRepository('JuniMods/Alpha', { pushed_at: '2026-01-02T00:00:00Z' }),
      createRepository('JuniMods/Beta', { pushed_at: '2026-01-03T00:00:00Z' }),
    ],
    [plansUrl('JuniMods/Alpha')]: PLANS,
    [plansUrl('JuniMods/Beta')]: PLANS,
  })

  const result = await discover()

  assert.deepEqual(
    result.repositories.map((repository) => [repository.fullName, repository.updatedAt]),
    [
      ['JuniMods/Beta', '2026-01-03T00:00:00Z'],
      ['JuniMods/Alpha', '2026-01-02T00:00:00Z'],
    ]
  )
})

test('CLI writes action outputs and never prints an unapproved private repository', (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'discovery-'))
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }))

  const routes = {
    [ORG_LIST_URL]: [
      createPrivateRepository('JuniMods/Approved'),
      createPrivateRepository('JuniMods/Secret'),
    ],
    [plansUrl('JuniMods/Approved')]: PLANS,
    [plansUrl('JuniMods/Secret')]: PLANS,
  }
  const preload = path.join(directory, 'mock-fetch.js')
  fs.writeFileSync(
    preload,
    `const routes = ${JSON.stringify(routes)}
globalThis.fetch = async (url) => ({
  ok: url in routes,
  status: url in routes ? 200 : 404,
  json: async () => routes[url],
  text: async () => '',
})`
  )
  const outputFile = path.join(directory, 'output')

  const { status, stdout, stderr } = spawnSync(
    process.execPath,
    ['--require', preload, path.join(__dirname, '../../scripts/discover-repositories.js')],
    {
      encoding: 'utf8',
      env: {
        PATH: process.env.PATH,
        GITHUB_ORG: 'JuniMods',
        ALLOW_PRIVATE_REPOS: 'JuniMods/Approved',
        GITHUB_OUTPUT: outputFile,
      },
    }
  )
  const outputs = Object.fromEntries(
    fs
      .readFileSync(outputFile, 'utf8')
      .trim()
      .split('\n')
      .map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)])
  )

  assert.equal(status, 0)
  assert.equal(outputs.count, '1')
  assert.deepEqual(namesOf({ repositories: JSON.parse(outputs.repositories) }), [
    'JuniMods/Approved',
  ])
  assert.equal(JSON.parse(stdout).count, 1)
  assert.doesNotMatch(stdout + stderr + JSON.stringify(outputs), /Secret/)
})

test('deploy workflow approves only JuniMods/JuniMods by default', () => {
  const workflow = fs.readFileSync(
    path.join(__dirname, '../../.github/workflows/build-and-deploy.yml'),
    'utf8'
  )

  assert.match(
    workflow,
    /ALLOW_PRIVATE_REPOS: \$\{\{ vars\.IMPLPLAN_ALLOW_PRIVATE_REPOS \|\| 'JuniMods\/JuniMods' \}\}/
  )
})
