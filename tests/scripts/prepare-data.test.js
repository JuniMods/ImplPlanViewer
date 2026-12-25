const test = require('node:test')
const assert = require('node:assert/strict')
const { spawnSync } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const { DEMO_REPOSITORIES, fetchDemoPlans } = require('../../scripts/demo-repositories.js')
const { prepareData } = require('../../scripts/prepare-data.js')

const createOutputDir = (t) => {
  const outputDir = fs.mkdtempSync(path.join(os.tmpdir(), 'prepare-data-'))
  t.after(() => fs.rmSync(outputDir, { recursive: true, force: true }))
  return outputDir
}

const readManifest = (outputDir, file) =>
  JSON.parse(fs.readFileSync(path.join(outputDir, file), 'utf8'))

test('the demo shows complete, incomplete, empty and failed repositories', async (t) => {
  t.mock.method(console, 'error', () => {})
  const outputDir = createOutputDir(t)

  const summary = await prepareData({
    repositories: DEMO_REPOSITORIES,
    loadPlans: fetchDemoPlans,
    publishFreeText: true,
    outputDir,
  })

  assert.deepEqual(summary, { totalRepositories: 4, failedRepositories: 1, totalPlans: 4 })
  assert.equal(readManifest(outputDir, 'example-cellar-4-plans.json').loadStatus, 'failed')
  const garden = readManifest(outputDir, 'example-garden-1-plans.json')
  assert.equal(garden.validation.errors.length, 1)
  assert.deepEqual(
    garden.plans.map(({ validationIssues }) => validationIssues.length > 0),
    [false, false, true]
  )
})

test('stops if the written data is invalid', async (t) => {
  const [garden] = DEMO_REPOSITORIES

  await assert.rejects(
    prepareData({
      repositories: [{ ...garden, htmlUrl: 'javascript:void 0' }],
      loadPlans: fetchDemoPlans,
      publishFreeText: true,
      outputDir: createOutputDir(t),
    }),
    /repositories\.json: repositories\[0\]\.htmlUrl must be /
  )
})

test('withholds the free text unless it is asked for', async (t) => {
  t.mock.method(console, 'error', () => {})
  const outputDir = createOutputDir(t)

  await prepareData({
    repositories: DEMO_REPOSITORIES,
    loadPlans: fetchDemoPlans,
    publishFreeText: false,
    outputDir,
  })

  const files = fs.readdirSync(outputDir)
  const content = files.map((file) => fs.readFileSync(path.join(outputDir, file), 'utf8')).join()
  assert.doesNotMatch(content, /three dry days|withheldIssues/)
})

test('the command writes to the configured folder', (t) => {
  const outputDir = createOutputDir(t)

  const { status, stdout } = spawnSync(
    process.execPath,
    [path.resolve(__dirname, '../../scripts/prepare-data.js'), '--demo'],
    { env: { ...process.env, MANIFEST_DATA_DIR: outputDir }, encoding: 'utf8' }
  )

  assert.equal(status, 0)
  assert.match(stdout, /4 plans, 4 repositories, 1 failed/)
  assert.ok(fs.existsSync(path.join(outputDir, 'repositories.json')))
})
