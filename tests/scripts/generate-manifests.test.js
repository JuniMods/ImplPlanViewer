const test = require('node:test')
const assert = require('node:assert/strict')
const { spawnSync } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const { generateManifests, repositoryToFilename } = require('../../scripts/generate-manifests.js')
const { validateManifests } = require('../../scripts/validate-manifests.js')
const { createPlan } = require('./support/plans.js')

const createOutputDir = (t) => {
  const outputDir = fs.mkdtempSync(path.join(os.tmpdir(), 'generate-manifests-'))
  t.after(() => fs.rmSync(outputDir, { recursive: true, force: true }))
  return outputDir
}

const createRepository = (id, fullName) => ({
  id,
  name: fullName.split('/')[1],
  fullName,
  description: null,
  htmlUrl: `https://github.com/${fullName}`,
  defaultBranch: 'main',
  private: false,
  archived: false,
  disabled: false,
  topics: [],
  planCount: 0,
  updatedAt: '2026-01-01T00:00:00.000Z',
})

// Returns the written files by repository name, `index` is repositories.json.
const generate = (t, input) => {
  const outputDir = createOutputDir(t)
  const result = generateManifests({ outputDir, ...input })
  const read = (file) => JSON.parse(fs.readFileSync(path.join(outputDir, file), 'utf8'))
  const manifests = result.writtenFiles.slice(1).map((file) => read(path.basename(file)))
  return {
    result,
    index: read('repositories.json'),
    manifests: Object.fromEntries(manifests.map((manifest) => [manifest.repository, manifest])),
    validation: validateManifests({ dataDir: outputDir }),
  }
}

test('repositoryToFilename creates deterministic file names', () => {
  assert.equal(
    repositoryToFilename({ fullName: 'JuniMods/ImplPlanViewer', id: 7 }),
    'junimods-implplanviewer-7-plans.json'
  )
})

test('generateManifests writes repository and per-repository manifest files', (t) => {
  const outputDir = createOutputDir(t)

  const result = generateManifests({
    outputDir,
    repositories: [
      {
        id: 1,
        name: 'ImplPlanViewer',
        fullName: 'JuniMods/ImplPlanViewer',
        description: null,
        htmlUrl: 'https://github.com/JuniMods/ImplPlanViewer',
        defaultBranch: 'main',
        private: false,
        archived: false,
        disabled: false,
        topics: ['impl-plan-viewer'],
        planCount: 0,
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ],
    parsedResults: [
      {
        repository: 'JuniMods/ImplPlanViewer',
        plans: [createPlan('JuniMods/ImplPlanViewer')],
      },
    ],
  })

  const repositoriesPath = path.join(outputDir, 'repositories.json')
  const repoPath = path.join(outputDir, 'junimods-implplanviewer-1-plans.json')

  assert.equal(result.summary.totalRepositories, 1)
  assert.equal(result.summary.totalPlans, 1)
  assert.equal(fs.existsSync(repositoriesPath), true)
  assert.equal(fs.existsSync(repoPath), true)

  const repositoriesPayload = JSON.parse(fs.readFileSync(repositoriesPath, 'utf8'))
  assert.equal(repositoriesPayload.totalRepositories, 1)
  assert.equal(repositoriesPayload.repositories[0].planCount, 1)
})

test('publishes the plans of every repository, even if their names look alike', (t) => {
  const { index, manifests, validation } = generate(t, {
    repositories: [createRepository(1, 'o/a.b'), createRepository(2, 'o/a-b')],
    parsedResults: [
      { repository: 'o/a.b', plans: [createPlan('o/a.b', 1), createPlan('o/a.b', 2)] },
      { repository: 'o/a-b', plans: [createPlan('o/a-b')] },
    ],
  })

  assert.equal(manifests['o/a.b'].totalPlans, 2)
  assert.equal(manifests['o/a-b'].totalPlans, 1)
  assert.ok(!JSON.stringify([index, manifests]).includes('loadStatus'))
  assert.ok(!('validation' in manifests['o/a.b']))
  assert.deepEqual(validation.errors, [])
})

test('marks a repository without a result as failed and publishes the others', (t) => {
  const { result, index, manifests, validation } = generate(t, {
    repositories: [createRepository(1, 'o/ok'), createRepository(2, 'o/broken')],
    parsedResults: [{ repository: 'o/ok', plans: [createPlan('o/ok')] }],
  })

  assert.deepEqual(
    index.repositories.map(({ fullName, loadStatus, planCount }) => [
      fullName,
      loadStatus,
      planCount,
    ]),
    [
      ['o/ok', undefined, 1],
      ['o/broken', 'failed', 0],
    ]
  )
  assert.equal(manifests['o/broken'].loadStatus, 'failed')
  assert.match(manifests['o/broken'].validation.errors[0], /could not be loaded/)
  assert.equal(result.summary.failedRepositories, 1)
  assert.deepEqual(validation.errors, [])
})

test('puts the latest repository and the lowest number first', (t) => {
  const before = Date.now()
  const { index, manifests } = generate(t, {
    repositories: [
      { ...createRepository(1, 'o/old'), updatedAt: '2026-01-01T00:00:00Z' },
      { ...createRepository(2, 'o/new'), updatedAt: '2026-01-02T00:00:00Z' },
    ],
    parsedResults: [
      { repository: 'o/old', plans: [10, 2].map((number) => createPlan('o/old', number)) },
      { repository: 'o/new', plans: [] },
    ],
  })

  assert.deepEqual(
    index.repositories.map(({ fullName }) => fullName),
    ['o/new', 'o/old']
  )
  assert.deepEqual(
    manifests['o/old'].plans.map(({ number }) => number),
    [2, 10]
  )
  for (const { generatedAt } of [index, manifests['o/old']]) {
    assert.ok(Date.parse(generatedAt) >= before && Date.parse(generatedAt) <= Date.now())
  }
})

test('passes errors and warnings of a repository on to its manifest', (t) => {
  const reported = { errors: ['x.md: Binary file'], warnings: ['y.md: Missing Scope frontmatter'] }
  const { manifests } = generate(t, {
    repositories: [createRepository(1, 'o/a')],
    parsedResults: [{ repository: 'o/a', plans: [createPlan('o/a')], validation: reported }],
  })

  assert.deepEqual(manifests['o/a'].validation, reported)
})

test('skips a plan with a duplicate id and reports it', (t) => {
  const { manifests } = generate(t, {
    repositories: [createRepository(1, 'o/a'), createRepository(2, 'o/b')],
    parsedResults: [
      { repository: 'o/a', plans: [createPlan('o/a', 1, { id: 'same' })] },
      { repository: 'o/b', plans: [createPlan('o/b', 1, { id: 'same' }), createPlan('o/b', 2)] },
    ],
  })

  assert.equal(manifests['o/a'].totalPlans, 1)
  assert.deepEqual(
    manifests['o/b'].plans.map((plan) => plan.id),
    ['o/b-2_plan']
  )
  assert.match(
    manifests['o/b'].validation.errors[0],
    /1_plan\.md: Plan id "same" is already in use/
  )
})

for (const [name, parsedResults] of [
  ['every repository failed', []],
  ['the remaining repositories have no plans', [{ repository: 'o/a', plans: [] }]],
  [
    'no repository has plans, without any failure',
    [
      { repository: 'o/a', plans: [] },
      { repository: 'o/b', plans: [] },
    ],
  ],
]) {
  test(`writes nothing if ${name}`, (t) => {
    const outputDir = path.join(createOutputDir(t), 'data')
    const repositories = [createRepository(1, 'o/a'), createRepository(2, 'o/b')]

    assert.throws(
      () => generateManifests({ outputDir, repositories, parsedResults }),
      /There are no plans to publish/
    )
    assert.equal(fs.existsSync(outputDir), false)
  })
}

test('generateManifests removes plans of repositories that are gone, but no other files', (t) => {
  const outputDir = createOutputDir(t)
  const input = (repository) => ({
    outputDir,
    repositories: [repository],
    parsedResults: [{ repository: repository.fullName, plans: [createPlan(repository.fullName)] }],
  })
  fs.writeFileSync(path.join(outputDir, 'notes.json'), '{}')

  generateManifests(input(createRepository(1, 'acme/garden')))
  generateManifests(input(createRepository(2, 'acme/kitchen')))

  assert.deepEqual(fs.readdirSync(outputDir).sort(), [
    'acme-kitchen-2-plans.json',
    'notes.json',
    'repositories.json',
  ])
})

test('the script also takes its input from the environment', (t) => {
  const outputDir = createOutputDir(t)
  const { status, stderr } = spawnSync(
    process.execPath,
    [path.join(__dirname, '../../scripts/generate-manifests.js')],
    {
      env: {
        PATH: process.env.PATH,
        MANIFEST_DATA_DIR: outputDir,
        MANIFEST_INPUT: JSON.stringify({
          repositories: [createRepository(1, 'o/a')],
          parsedResults: [{ repository: 'o/a', plans: [createPlan('o/a')] }],
        }),
      },
      input: '',
      encoding: 'utf8',
    }
  )

  assert.equal(status, 0, stderr)
  assert.deepEqual(fs.readdirSync(outputDir).sort(), ['o-a-1-plans.json', 'repositories.json'])
})
