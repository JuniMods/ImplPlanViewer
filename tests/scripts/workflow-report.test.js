const test = require('node:test')
const assert = require('node:assert/strict')

const { annotate, buildSummary } = require('../../scripts/workflow-report.js')

const createOutcome = (fullName, overrides = {}) => ({
  repository: { fullName },
  failed: false,
  plans: [{}],
  validation: { errors: [], warnings: [] },
  statistics: { foundFiles: 1, loadedFiles: 1 },
  ...overrides,
})

test('summary shows the numbers and messages of every repository', () => {
  const summary = buildSummary([
    createOutcome('o/fine'),
    createOutcome('o/gaps', {
      validation: { errors: [], warnings: ['a_<b>|c.md: no\nscope'] },
      statistics: { foundFiles: 2, loadedFiles: 1 },
    }),
    createOutcome('o/empty', { plans: [], statistics: { foundFiles: 0, loadedFiles: 0 } }),
    createOutcome('o/down', {
      failed: true,
      plans: [],
      validation: { errors: ['not loaded'], warnings: [] },
      statistics: {},
    }),
  ])

  assert.match(summary, /\| o\/fine \| ✅ ok \| 1 \| 1 \| 1 \| 0 \| 0 \|/)
  assert.match(summary, /\| o\/gaps \| ⚠️ incomplete \| 2 \| 1 \| 1 \| 0 \| 1 \|/)
  assert.match(summary, /\| o\/empty \| ⚠️ no plans \| 0 \| 0 \| 0 \| 0 \| 0 \|/)
  assert.match(summary, /\| o\/down \| ❌ failed \| – \| – \| 0 \| 1 \| 0 \|/)
  assert.match(summary, /- ⚠️ a&#95;&#60;b&#62;&#124;c\.md: no scope\n/)
  assert.doesNotMatch(summary, /### o\/fine/)
})

test('summary limits the number of messages', () => {
  const warnings = Array.from({ length: 130 }, (_, index) => `warning ${index}`)
  const summary = buildSummary([createOutcome('o/a', { validation: { errors: [], warnings } })])

  assert.equal([...summary.matchAll(/- ⚠️/g)].length, 100)
  assert.match(summary, /- … and 30 more\n$/)
})

test('annotations cannot be used to inject further workflow commands', (t) => {
  const lines = []
  t.mock.method(console, 'error', (line) => lines.push(line))
  const previous = process.env.GITHUB_ACTIONS
  t.after(() => {
    if (previous === undefined) {
      delete process.env.GITHUB_ACTIONS
    } else {
      process.env.GITHUB_ACTIONS = previous
    }
  })
  process.env.GITHUB_ACTIONS = 'true'

  annotate('warning', 'o/a, b:c', 'x\n::error::y 100%')

  assert.deepEqual(lines, ['::warning title=o/a%2C b%3Ac::x%0A::error::y 100%25'])
})
