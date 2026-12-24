const test = require('node:test')
const assert = require('node:assert/strict')
const { spawnSync } = require('node:child_process')
const path = require('node:path')

const PARSE_SCRIPT = path.resolve(__dirname, '../../scripts/parse-plans.js')

// The parser needs up to three seconds per test, even on a busy machine. A single pattern that tries
// every split of a long run needs about 40 seconds, so the limit finds it without being tight.
const RUN_LENGTH = 200_000
const TIME_LIMIT_MS = 20_000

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
}

const fill = (filler) => filler.repeat(Math.ceil(RUN_LENGTH / filler.length))

// Every section has its own rules, so the text appears in each of them.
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

// Free text is removed before the parser reads the sections, so they are not repeated here.
const createFreeText = (text) => [text, '## Notes', text, '## Rollout', 'b'].join('\n')

const assertFast = (texts, publishFreeText) => {
  const toContent = publishFreeText ? createContent : createFreeText
  const files = texts.map((text, index) => ({
    name: `${index + 1}_plan.md`,
    path: `implementation-plans/${index + 1}_plan.md`,
    content: toContent(text),
  }))

  // A separate process, because nothing else can stop a pattern that is still searching.
  const { error, status, stdout, stderr } = spawnSync(process.execPath, [PARSE_SCRIPT], {
    input: JSON.stringify({ repository: 'acme/garden', files }),
    env: { ...process.env, PARSE_INPUT: '', PUBLISH_FREE_TEXT: String(publishFreeText) },
    encoding: 'utf8',
    maxBuffer: Infinity,
    timeout: TIME_LIMIT_MS,
  })

  assert.equal(error, undefined, `Parser did not finish within ${TIME_LIMIT_MS} ms`)
  assert.equal(status, 0, stderr)
  const { plans, validation } = JSON.parse(stdout)
  assert.deepEqual(validation.errors, [])
  assert.equal(plans.length, files.length)
}

for (const [name, start] of Object.entries(LINE_STARTS)) {
  test(`the parser is fast for a long line: ${name}`, () => {
    // The end keeps patterns from matching that expect the run at the end of the line.
    const lines = FILLERS.map((filler) => `${start}${fill(filler)}b`)
    assertFast(lines, true)
    assertFast(lines, false)
  })
}

for (const [name, lines] of Object.entries(LINE_GROUPS)) {
  test(`the parser is fast for many lines: ${name}`, () => {
    assertFast([fill(lines)], true)
    assertFast([fill(lines)], false)
  })
}
