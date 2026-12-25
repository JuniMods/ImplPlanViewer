const test = require('node:test')
const assert = require('node:assert/strict')
const { spawnSync } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const { generateManifests } = require('../../scripts/generate-manifests.js')
const { validateManifests } = require('../../scripts/validate-manifests.js')
const { createPlan } = require('./support/plans.js')

const INDEX_FILE = 'repositories.json'
const PLANS_FILE = 'junimods-implplanviewer-1-plans.json'
const FAILED_FILE = 'junimods-broken-2-plans.json'

const repository = {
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
}
const createPlans = () => [1, 2].map((number) => createPlan(repository.fullName, number))

/** Writes one repository with these plans and one that failed. */
const writeManifests = (t, plans = createPlans()) => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'validate-manifests-'))
  t.after(() => fs.rmSync(dataDir, { recursive: true, force: true }))
  generateManifests({
    outputDir: dataDir,
    repositories: [repository, { ...repository, id: 2, fullName: 'JuniMods/Broken' }],
    parsedResults: [{ repository: repository.fullName, plans }],
  })
  return dataDir
}

const changeManifest = (dataDir, file, change) => {
  const filePath = path.join(dataDir, file)
  const manifest = JSON.parse(fs.readFileSync(filePath, 'utf8'))
  change(manifest)
  fs.writeFileSync(filePath, JSON.stringify(manifest), 'utf8')
}

const runScript = (args, env = {}) =>
  spawnSync(
    process.execPath,
    [path.join(__dirname, '../../scripts/validate-manifests.js'), ...args],
    { env: { PATH: process.env.PATH, ...env }, encoding: 'utf8' }
  )

test('accepts generated manifests', (t) => {
  assert.deepEqual(validateManifests({ dataDir: writeManifests(t) }), {
    valid: true,
    errors: [],
    warnings: [],
  })
})

// One entry per rule. A text has to be the only message, a pattern may leave out the details.
for (const [name, file, change, expected] of [
  [
    'an outdated version',
    INDEX_FILE,
    (index) => (index.version = '1.0.0'),
    'version must be 2.0.0',
  ],
  [
    'a wrong number of repositories',
    INDEX_FILE,
    (index) => (index.totalRepositories = 3),
    'totalRepositories is 3, but there are 2',
  ],
  [
    'two repositories with the same ID',
    INDEX_FILE,
    (index) => (index.repositories[1].id = index.repositories[0].id),
    'repositories[1].id is used twice: 1',
  ],
  [
    'a link that is not http(s)',
    INDEX_FILE,
    (index) => (index.repositories[0].htmlUrl = 'javascript:void 0'),
    'repositories[0].htmlUrl must be a valid http(s) URL',
  ],
  [
    'a repository without a name',
    INDEX_FILE,
    (index) => (index.repositories[0].name = ' '),
    'repositories[0].name must be a non-empty string',
  ],
  [
    'a wrong number of plans in the list of repositories',
    INDEX_FILE,
    (index) => (index.repositories[0].planCount = 99),
    'repository planCount does not match totalPlans',
  ],
  [
    'a failed repository that is marked in one file only',
    INDEX_FILE,
    (index) => delete index.repositories[1].loadStatus,
    'loadStatus does not match repositories.json',
  ],
  [
    'a failed repository with plans',
    FAILED_FILE,
    (manifest) => {
      manifest.plans = [createPlan('JuniMods/Broken')]
      manifest.totalPlans = 1
    },
    /failed repository must not have plans/,
  ],
  [
    'a wrong number of plans',
    PLANS_FILE,
    (manifest) => (manifest.totalPlans = 5),
    'totalPlans is 5, but there are 2',
  ],
  [
    'two plans with the same ID',
    PLANS_FILE,
    (manifest) => (manifest.plans[1].id = manifest.plans[0].id),
    'plans[1].id is used twice: JuniMods/ImplPlanViewer-1_plan',
  ],
  [
    'the plans of another repository',
    PLANS_FILE,
    (manifest) => (manifest.repository = 'JuniMods/Other'),
    'repository field mismatch',
  ],
  [
    'a plan of another repository',
    PLANS_FILE,
    (manifest) => (manifest.plans[0].repository = 'JuniMods/Other'),
    'JuniMods/ImplPlanViewer-1_plan belongs to JuniMods/Other',
  ],
  [
    'an unknown type',
    PLANS_FILE,
    ({ plans }) => (plans[0].type = 'party'),
    /plans\[0\]\.type must/,
  ],
  [
    'an unknown priority',
    PLANS_FILE,
    ({ plans }) => (plans[1].priority = 'urgent'),
    /plans\[1\]\.priority must/,
  ],
  [
    'a plan without a title',
    PLANS_FILE,
    ({ plans }) => (plans[0].title = ''),
    /plans\[0\]\.title must/,
  ],
  [
    'a plan without a scope',
    PLANS_FILE,
    ({ plans }) => delete plans[0].scope,
    /plans\[0\]\.scope must/,
  ],
  [
    'impossible progress',
    PLANS_FILE,
    ({ plans }) => (plans[0].completionPercentage = 120),
    'plans[0].completionPercentage must be a number from 0 to 100',
  ],
  [
    'a step without a status',
    PLANS_FILE,
    ({ plans }) => delete plans[0].implementationSteps[0].steps[1].completed,
    'plans[0].implementationSteps[0].steps[1].completed must be boolean',
  ],
  [
    'a source link that is not http(s)',
    PLANS_FILE,
    ({ plans }) => (plans[0].sourceUrl = 'javascript:void 0'),
    'plans[0].sourceUrl must be a valid http(s) URL',
  ],
]) {
  test(`rejects ${name}`, (t) => {
    const dataDir = writeManifests(t)
    changeManifest(dataDir, file, change)

    const { valid, errors } = validateManifests({ dataDir })

    assert.equal(valid, false)
    if (expected instanceof RegExp) {
      assert.match(errors.join('; '), expected)
    } else {
      assert.equal(errors.length, 1)
      assert.ok(errors[0].endsWith(`: ${expected}`), errors[0])
    }
    assert.match(errors[0], /^(repositories|junimods-\w+-\d-plans)\.json: /)
  })
}

test('rejects a missing file', (t) => {
  const dataDir = writeManifests(t)
  fs.rmSync(path.join(dataDir, PLANS_FILE))
  assert.deepEqual(validateManifests({ dataDir }).errors, [
    `Missing repository manifest file: ${PLANS_FILE}`,
  ])

  fs.rmSync(path.join(dataDir, INDEX_FILE))
  assert.deepEqual(validateManifests({ dataDir }), {
    valid: false,
    errors: ['repositories.json not found'],
    warnings: [],
  })
})

test('names every field that breaks the contract', (t) => {
  const dataDir = writeManifests(t, [
    createPlan(repository.fullName, 1, { sourceUrl: 'https://example.com/plan' }),
    createPlan(repository.fullName, 2, { sourceUrl: 'nowhere', type: 'party' }),
    createPlan(repository.fullName, 3, { scope: undefined }),
  ])

  const { errors } = validateManifests({ dataDir })

  assert.deepEqual(errors.map((error) => error.replace(/ must .*/, '')).sort(), [
    `${PLANS_FILE}: plans[1].sourceUrl`,
    `${PLANS_FILE}: plans[1].type`,
    `${PLANS_FILE}: plans[2].scope`,
  ])
})

test('warns about files that belong to no repository', (t) => {
  const dataDir = writeManifests(t)
  fs.writeFileSync(path.join(dataDir, 'orphan-plans.json'), '{}', 'utf8')

  const { valid, warnings } = validateManifests({ dataDir })

  assert.equal(valid, true)
  assert.deepEqual(warnings, ['Orphaned manifest file detected: orphan-plans.json'])
})

test('the script checks the given folder and stops the workflow for an invalid one', (t) => {
  const dataDir = writeManifests(t)
  assert.equal(runScript([dataDir]).status, 0)
  assert.equal(runScript(['missing'], { MANIFEST_DATA_DIR: dataDir }).status, 0)

  changeManifest(dataDir, INDEX_FILE, (index) => (index.version = '1.0.0'))
  const { status, stdout } = runScript([dataDir])
  assert.equal(status, 1)
  assert.deepEqual(JSON.parse(stdout).errors, ['repositories.json: version must be 2.0.0'])
})
