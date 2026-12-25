const { describe, test } = require('node:test')
const assert = require('node:assert/strict')
const { spawn } = require('node:child_process')
const os = require('node:os')
const path = require('node:path')
const { text } = require('node:stream/consumers')

const PARSE_SCRIPT = path.resolve(__dirname, '../../scripts/parse-plans.js')
const REPORT_CPU_TIME = path.join(__dirname, 'support/report-cpu-time.js')

// The parser needs up to three seconds of processor time per test. A single pattern that tries every
// split of a long run needs about 40 seconds, so the limit finds it without being tight. The time on
// the clock says nothing on a busy machine and only stops a pattern that would never end.
const RUN_LENGTH = 200_000
const CPU_LIMIT_MS = 20_000
const TIMEOUT_MS = 300_000

const FILLERS = [' ', '\t', '*', ' *a', '`', '#', '-', '[', '[a](', '1', 'a ', '🎨 ', '\u2028']

// A character before the run matters: `\s*` in front of the text would take all the spaces.
const LINE_STARTS = {
  'plain text': '',
  title: '# a',
  'section heading': '## a',
  'change heading': '### 1. a',
  'phase heading': '### Phase 1',
  'phase without markup': 'Phase 1',
  'bold line': '**',
  'heading with brackets': '### Notes (',
  quote: '> **',
  'frontmatter field': '> **Scope:** a',
  'quoted frontmatter field': '> **Scope:** `',
  'unfinished frontmatter field': '> **Scope',
  'change field': '- **What:** ',
  'unfinished change field': '- **What',
  'list item': '- ',
  'numbered item': '1. ',
  checkbox: '- [ ] ',
  'unfinished checkbox': '- [',
  'code fence': '```',
  separator: '---',
  comment: '<!-- ',
}

const LINE_GROUPS = {
  'unclosed code fences': '```js\n~~~md\n',
  'points below an empty field': '- **How:**\n- a\n'.padEnd(RUN_LENGTH, '- a\n'),
  'wrapped lines': '- [ ] a\n'.padEnd(RUN_LENGTH, 'a\n'),
  'blank lines': '\n',
  'unclosed comments': '<!-- a\n',
  'code blocks': '```\na\n```\n',
  'nested code blocks': '```\n```js\n```\n',
  comments: '<!-- a\n<!-- b -->\n',
  'underlined paragraphs': 'a\nb\n---\n',
  separators: 'a\n'.padEnd(RUN_LENGTH, '---\n'),
}

const fill = (filler) => filler.repeat(Math.ceil(RUN_LENGTH / filler.length))

// Every section has its own rules, so the text appears in each of them. Whether free text is
// published makes no difference for the parser.
const createContent = (text) =>
  [
    text,
    '## Objective',
    text,
    '## Proposed Changes\n### Shed',
    text,
    '## Implementation Steps',
    text,
    '## Success Criteria',
    text,
  ].join('\n')

const assertFast = async (texts) => {
  const files = texts.map((text, index) => ({
    name: `${index + 1}_plan.md`,
    path: `implementation-plans/${index + 1}_plan.md`,
    content: createContent(text),
  }))

  // A separate process, because nothing else can stop a pattern that is still searching.
  const child = spawn(process.execPath, ['--require', REPORT_CPU_TIME, PARSE_SCRIPT], {
    env: { ...process.env, PARSE_INPUT: '', PUBLISH_FREE_TEXT: 'true' },
    stdio: ['pipe', 'pipe', 'pipe', 'pipe'],
    timeout: TIMEOUT_MS,
  })
  const closed = new Promise((resolve) => child.on('close', resolve))
  child.stdin.end(JSON.stringify({ repository: 'acme/garden', files }))
  const [stdout, stderr, cpuTime] = await Promise.all(
    [
      child.stdout,
      child.stderr,
      /** @type {import('node:stream').Readable} */ (child.stdio[3]),
    ].map((stream) => text(stream))
  )

  assert.equal(await closed, 0, stderr || `Parser did not finish within ${TIMEOUT_MS} ms`)
  const { plans, validation } = JSON.parse(stdout)
  assert.deepEqual(validation.errors, [])
  assert.equal(plans.length, files.length)
  assert.ok(Number(cpuTime) > 0)
  assert.ok(Number(cpuTime) < CPU_LIMIT_MS, `Parser needed ${cpuTime} ms of processor time`)
}

describe('the parser is fast', { concurrency: os.availableParallelism() }, () => {
  for (const [name, start] of Object.entries(LINE_STARTS)) {
    test(`for a long line: ${name}`, () =>
      // The end keeps patterns from matching that expect the run at the end of the line.
      assertFast(FILLERS.map((filler) => `${start}${fill(filler)}b`)))
  }

  for (const [name, lines] of Object.entries(LINE_GROUPS)) {
    test(`for many lines: ${name}`, () => assertFast([fill(lines)]))
  }
})
