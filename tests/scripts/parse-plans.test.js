const test = require('node:test')
const assert = require('node:assert/strict')
const { spawnSync } = require('node:child_process')
const path = require('node:path')

const { parsePlans } = require('../../scripts/parse-plans.js')
const { FREE_TEXTS, PLAN_CONTENT, createFile } = require('./support/plans.js')

const REPOSITORY = 'JuniMods/ImplPlanViewer'

const parseFiles = (...files) => parsePlans({ repository: REPOSITORY, files })

const runScript = (input, env = {}) =>
  spawnSync(process.execPath, [path.join(__dirname, '../../scripts/parse-plans.js')], {
    input,
    env: { PATH: process.env.PATH, ...env },
    encoding: 'utf8',
  })

test('parsePlans delivers every field the app shows', () => {
  const htmlUrl = `https://github.com/${REPOSITORY}/blob/main/implementation-plans/001_shed.md`
  const createdAt = '2026-01-01T00:00:00Z'
  const updatedAt = '2026-01-02T00:00:00Z'
  const files = [createFile('001_shed.md', { htmlUrl, createdAt, updatedAt })]
  const result = parsePlans({ repository: REPOSITORY, files }, { publishFreeText: true })

  assert.deepEqual(result.plans, [
    {
      id: `${REPOSITORY}-001_shed`,
      repository: REPOSITORY,
      number: 1,
      path: 'implementation-plans/001_shed.md',
      title: 'Paint the shed',
      type: 'chore',
      scope: 'Garden, Shed (roof, door)',
      priority: 'high',
      completionPercentage: 40,
      objective: 'The shed is grey.',
      objectiveExcerpt: 'The shed is grey.',
      currentState: 'Nobody has painted it.',
      proposedChanges: [
        {
          heading: 'Shed',
          emoji: '🎨',
          what: 'Replace the grey paint',
          why: 'Red is easier to find',
          how: 'Use a brush',
        },
      ],
      implementationSteps: [
        {
          number: 1,
          name: 'Prepare',
          steps: [
            { text: 'Buy paint', completed: true },
            { text: 'Clean the wall', completed: false },
          ],
        },
        { number: 2, name: 'Paint', steps: [{ text: 'Paint the wall', completed: false }] },
      ],
      testingStrategy: '- Look at it.',
      rollout: '- Invite the neighbours.',
      successCriteria: [
        { text: 'Paint is there', completed: true },
        { text: 'Shed is red', completed: false },
      ],
      notes: '- Needs a dry day.',
      scopeAreas: [
        { name: 'Garden', source: 'frontmatter', mentions: 1 },
        { name: 'Shed', source: 'frontmatter', changeType: 'modify', mentions: 5 },
      ],
      sourceUrl: htmlUrl,
      createdAt,
      updatedAt,
      validationIssues: [],
    },
  ])
  assert.deepEqual(result.validation, { errors: [], warnings: [] })
  assert.deepEqual(result.statistics, { foundFiles: 1, loadedFiles: 1, totalPlans: 1 })
})

test('parsePlans reads both forms of file names and sorts by number', () => {
  const { plans, validation } = parseFiles(
    createFile('10-implementation-plan-roof.md'),
    createFile('002_door.md'),
    createFile('ideas.md')
  )

  assert.deepEqual(
    plans.map((plan) => plan.number),
    [0, 2, 10]
  )
  assert.deepEqual(validation.warnings, [
    'implementation-plans/ideas.md: File name does not start with a plan number',
  ])
})

test('parsePlans reports numbers that are used twice', () => {
  const { plans, validation } = parseFiles(
    createFile('3_a.md'),
    createFile('003_b.md'),
    createFile('4_c.md'),
    createFile('x.md'),
    createFile('y.md')
  )

  assert.equal(plans.length, 5)
  assert.deepEqual(validation.warnings.filter((warning) => warning.includes('is used by')).sort(), [
    'implementation-plans/003_b.md: Plan number 3 is used by 2 files',
    'implementation-plans/3_a.md: Plan number 3 is used by 2 files',
  ])
})

test('parsePlans keeps running with warnings for missing frontmatter', () => {
  const { plans, validation } = parseFiles(
    createFile('002_gaps.md', {
      content: '# Implementation Plan: Missing fields\n\n## Success Criteria\n- [ ] one',
    })
  )

  assert.equal(plans[0].type, 'unknown')
  assert.equal(plans[0].priority, 'unknown')
  assert.equal(validation.warnings.length, 1)
  assert.match(validation.warnings[0], /^implementation-plans\/002_gaps\.md: /)
})

test('parsePlans reports missing parts of a plan and stays silent for a complete one', () => {
  const { plans, validation } = parseFiles(
    createFile('001_complete.md', { content: PLAN_CONTENT.replace(/## Notes[^]*/, '') }),
    createFile('002_gaps.md', {
      content: PLAN_CONTENT.replace(/^# .*/, '')
        .replace(/## Rollout[^]*?---/, '')
        .replace(/1\. \*\*Phase[^]*?---/, 'Just do it.'),
    })
  )

  assert.deepEqual(
    plans.map((plan) => plan.validationIssues),
    [
      [],
      [
        'Title not recognized',
        'Section missing or empty: Rollout',
        'No checkboxes recognized in Implementation Steps',
        'Text outside of the list in Implementation Steps is not shown',
      ],
    ]
  )
  assert.equal(validation.warnings.length, 1)
})

test('parsePlans drops an invalid link or date instead of the plan', () => {
  const { plans, validation } = parseFiles(
    createFile('001_a.md', { htmlUrl: 'javascript:void 0', updatedAt: 'yesterday' })
  )

  assert.equal(plans.length, 1)
  assert.ok(!('sourceUrl' in plans[0]))
  assert.ok(!('updatedAt' in plans[0]))
  assert.deepEqual(validation.errors, [])
  assert.match(validation.warnings[0], /not a valid http\(s\) URL; Update date is not an ISO 8601/)
})

test('parsePlans leaves out a plan that breaks the contract and keeps the others', () => {
  const { plans, validation } = parseFiles(
    createFile('.md', { content: 'No title, and no file name to use instead' }),
    createFile('002_b.md')
  )

  assert.deepEqual(
    plans.map((plan) => plan.number),
    [2]
  )
  assert.equal(validation.errors.length, 1)
  assert.match(validation.errors[0], /^implementation-plans\/\.md: title must be /)
})

test('parsePlans passes on what fetch-plans.js reported', () => {
  const result = parsePlans({
    repository: REPOSITORY,
    files: [createFile('1_a.md')],
    validation: { errors: ['a: Binary file'], warnings: ['b: No dates'] },
    metadata: { foundCount: 2 },
  })

  assert.deepEqual(result.validation, { errors: ['a: Binary file'], warnings: ['b: No dates'] })
  assert.equal(result.statistics.foundFiles, 2)
  assert.equal(result.statistics.loadedFiles, 1)
})

test('parsePlans reports invalid input file payloads as errors', () => {
  const { plans, validation } = parseFiles(createFile('003_invalid.md', { content: undefined }))

  assert.deepEqual(plans, [])
  assert.deepEqual(validation.errors, ['implementation-plans/003_invalid.md: Invalid file payload'])
})

test('parsePlans withholds only the free text by default', () => {
  const files = [createFile('001_shed.md')]
  const [withheld] = parsePlans({ repository: REPOSITORY, files }).plans
  const [complete] = parsePlans({ repository: REPOSITORY, files }, { publishFreeText: true }).plans

  assert.deepEqual(withheld, {
    ...complete,
    objective: '',
    objectiveExcerpt: '',
    currentState: '',
    notes: '',
    freeTextWithheld: true,
  })
  assert.ok(!('freeTextWithheld' in complete))
})

test('the script publishes the free text only for the value "true"', () => {
  const input = JSON.stringify({ repository: REPOSITORY, files: [createFile('001_shed.md')] })

  for (const value of [undefined, '', 'false', 'TRUE', '1', 'yes', ' true']) {
    const { status, stdout, stderr } = runScript(
      input,
      value === undefined ? {} : { PUBLISH_FREE_TEXT: value }
    )
    assert.equal(status, 0, stderr)
    assert.equal(JSON.parse(stdout).plans[0].freeTextWithheld, true)
    for (const text of FREE_TEXTS) {
      assert.ok(!`${stdout}${stderr}`.includes(text), `${value}: ${text}`)
    }
  }

  const { stdout } = runScript(input, { PUBLISH_FREE_TEXT: 'true' })
  for (const text of FREE_TEXTS) {
    assert.ok(stdout.includes(text), text)
  }
})

test('the script also takes its input from the environment', () => {
  const PARSE_INPUT = JSON.stringify({ repository: REPOSITORY, files: [createFile('001_shed.md')] })
  const { status, stdout, stderr } = runScript('', { PARSE_INPUT })

  assert.equal(status, 0, stderr)
  assert.equal(JSON.parse(stdout).plans[0].title, 'Paint the shed')
})

test('the script does not quote input that is no JSON', () => {
  const { status, stderr } = runScript('{"files": The shed is grey.}')

  assert.equal(status, 1)
  assert.match(stderr, /Input payload is not valid JSON/)
  assert.doesNotMatch(stderr, /shed/)
})
