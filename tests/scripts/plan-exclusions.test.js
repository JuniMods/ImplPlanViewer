const test = require('node:test')
const assert = require('node:assert/strict')
const { spawnSync } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const { describeMissingPlans: describeListing } = require('../../scripts/fetch-plans.js')
const { isExcludedPlan, parsePlanExclusions } = require('../../scripts/plan-exclusions.js')

const INVALID_VALUES = [
  'acme/garden',
  'acme/garden:',
  'acme/garden:12,',
  'acme/garden:12,,15',
  'acme/garden:12 15',
  'acme/garden:12-15',
  'acme/garden:#12',
  'acme/garden:-12',
  'garden:12',
  'https://github.com/acme/garden:12',
  'acme/garden:12,acme/kitchen:3',
  'acme/garden:12\nacme/kitchen:3',
  'acme/garden:12;;acme/kitchen:3',
  'acme/garden:12;kitchen',
  '12,15',
  ';',
]

/**
 * @param {string} script
 * @param {{ args?: string[], env?: Record<string, string> }} [options]
 */
const runScript = (script, { args = [], env = {} } = {}) =>
  spawnSync(process.execPath, [path.join(__dirname, '../../scripts', script), ...args], {
    encoding: 'utf8',
    // Nothing listens there, so a request would fail with a different message.
    env: {
      PATH: process.env.PATH,
      GITHUB_ACTIONS: 'true',
      GITHUB_API_URL: 'http://127.0.0.1:1',
      ...env,
    },
  })

// Stands for "Re-run failed jobs": `result` was stored before the current value was set.
const collect = (t, result, EXCLUDE_PLANS) => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'exclusions-'))
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }))
  const discoveryFile = path.join(cwd, 'discovery.json')
  const parsedDir = path.join(cwd, 'parsed')
  fs.writeFileSync(discoveryFile, JSON.stringify({ repositories: [] }))
  fs.mkdirSync(parsedDir)
  fs.writeFileSync(path.join(parsedDir, 'parsed-1.json'), JSON.stringify(result))
  return runScript('collect-parsed-results.js', {
    args: [discoveryFile, parsedDir],
    env: { EXCLUDE_PLANS },
  })
}

/** @param {{ files?: string[], errors?: string[], warnings?: string[] }} parts */
const createResult = ({ files = [], errors = [], warnings = [] }) => ({
  repository: 'acme/garden',
  plans: files.map((name) => ({ path: `implementation-plans/${name}` })),
  validation: { errors, warnings },
})

const describeMissingPlans = (folders) =>
  describeListing(folders.map((name) => ({ type: 'dir', name })))

test('nothing is excluded without a value', () => {
  for (const value of [undefined, '', ' \n']) {
    assert.equal(parsePlanExclusions(value).size, 0)
  }
  assert.equal(isExcludedPlan(new Map(), 'acme/garden', '012_name.md'), false)
})

test('numbers match both file name forms, but only as a whole and in their repository', () => {
  const exclusions = parsePlanExclusions(
    ' Acme/Garden : 012, 15 ;acme/kitchen.v2:3; acme/garden:7;\n'
  )
  const isExcluded = (repository, names) =>
    names.map((name) => isExcludedPlan(exclusions, repository, name))

  assert.deepEqual(
    isExcluded('acme/garden', [
      '012_a.md',
      '12-implementation-plan-a.md',
      '12 a.md',
      '15_a.md',
      '007_a.md',
    ]),
    [true, true, true, true, true]
  )
  assert.deepEqual(
    isExcluded('acme/garden', ['112_a.md', '120_a.md', '1_a.md', '2-a.md', '003_a.md', 'a_12.md']),
    [false, false, false, false, false, false]
  )
  assert.deepEqual(isExcluded('ACME/kitchen.V2', ['003_a.md', '012_a.md']), [true, false])
  assert.deepEqual(isExcluded('other/garden', ['012_a.md']), [false])
})

test('an invalid value stops fetching and publishing without being shown', (t) => {
  for (const value of INVALID_VALUES) {
    assert.throws(() => parsePlanExclusions(value), /^Error: EXCLUDE_PLANS is invalid\./, value)
  }

  const value = 'acme/garden:12;acme/kitchen'
  for (const { status, stdout, stderr } of [
    runScript('fetch-plans.js', { env: { EXCLUDE_PLANS: value, REPOSITORY: 'acme/shed' } }),
    collect(t, createResult({ files: ['001_a.md'] }), value),
  ]) {
    assert.equal(status, 1)
    assert.equal(stdout, '')
    assert.match(stderr, /EXCLUDE_PLANS is invalid/)
    assert.doesNotMatch(stderr, /acme|garden|kitchen|12/)
  }
})

test('stored results with a plan that is now excluded are not published', (t) => {
  for (const result of [
    { files: ['001_a.md', '012_secret.md'] },
    { errors: ['implementation-plans/12-secret.md: File not found'] },
    { warnings: ['implementation-plans/012_secret.md: Missing Scope frontmatter'] },
    { warnings: [describeMissingPlans(['done', '012_secret'])] },
  ]) {
    const { status, stdout, stderr } = collect(t, createResult(result), 'Acme/garden:12')
    assert.equal(status, 1)
    assert.equal(stdout, '')
    assert.match(stderr, /Start a new run/)
    assert.doesNotMatch(stderr, /secret|garden|12/)
  }
})

test('stored results without excluded plans are published', (t) => {
  const result = createResult({
    files: ['001_a.md', '112_b.md'],
    warnings: [
      'implementation-plans/001_a.md: See implementation-plans/012_other.md',
      describeMissingPlans(['112_done', 'done_12']),
    ],
  })
  const { status, stdout, stderr } = collect(t, result, 'acme/garden:12; acme/kitchen:1')

  assert.equal(status, 0, stderr)
  assert.deepEqual(JSON.parse(stdout).parsedResults, [result])
})
