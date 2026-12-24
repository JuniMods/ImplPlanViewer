const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const { generateManifests, repositoryToFilename } = require('../../scripts/generate-manifests.js')
const { validateManifests } = require('../../scripts/validate-manifests.js')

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

const createPlan = (id) => ({
  id,
  path: `implementation-plans/${id}.md`,
  number: 1,
  type: 'chore',
  scope: 'CI',
  priority: 'high',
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
        plans: [
          {
            id: 'JuniMods/ImplPlanViewer-001_test',
            number: 1,
            type: 'chore',
            scope: 'CI',
            priority: 'high',
          },
        ],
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
      { repository: 'o/a.b', plans: [createPlan('p1'), createPlan('p2')] },
      { repository: 'o/a-b', plans: [createPlan('p3')] },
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
    parsedResults: [{ repository: 'o/ok', plans: [createPlan('p1')] }],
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

test('passes errors and warnings of a repository on to its manifest', (t) => {
  const reported = { errors: ['x.md: Binary file'], warnings: ['y.md: Missing Scope frontmatter'] }
  const { manifests } = generate(t, {
    repositories: [createRepository(1, 'o/a')],
    parsedResults: [{ repository: 'o/a', plans: [createPlan('p1')], validation: reported }],
  })

  assert.deepEqual(manifests['o/a'].validation, reported)
})

test('skips a plan with a duplicate id and reports it', (t) => {
  const { manifests } = generate(t, {
    repositories: [createRepository(1, 'o/a'), createRepository(2, 'o/b')],
    parsedResults: [
      { repository: 'o/a', plans: [createPlan('same')] },
      { repository: 'o/b', plans: [createPlan('same'), createPlan('other')] },
    ],
  })

  assert.equal(manifests['o/a'].totalPlans, 1)
  assert.deepEqual(
    manifests['o/b'].plans.map((plan) => plan.id),
    ['other']
  )
  assert.match(manifests['o/b'].validation.errors[0], /same\.md: Plan id "same" is already in use/)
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
