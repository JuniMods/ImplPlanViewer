const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const workflowDir = path.join(__dirname, '../../.github/workflows')
const read = (file) => fs.readFileSync(path.join(workflowDir, file), 'utf8')

test('all actions are pinned to a commit with a version comment', () => {
  for (const file of fs.readdirSync(workflowDir)) {
    for (const [, action] of read(file).matchAll(/uses: (?!\.\/)(.+)/g)) {
      assert.match(action, /^[\w./-]+@[0-9a-f]{40} # v\d+\.\d+\.\d+$/, file)
    }
  }
})

test('parsed results have unique file names, because all artifacts land in one folder', () => {
  const workflow = read('build-and-deploy.yml')
  assert.match(workflow, /path: parsed-\$\{\{ matrix\.repository\.id \}\}\.json/)
  assert.match(workflow, /pattern: parsed-\*\n\s+merge-multiple: true/)
})

test('intermediate results expire, so that an old run cannot publish them again', () => {
  const uploads = read('build-and-deploy.yml').split('uses: actions/upload-artifact@').slice(1)
  assert.equal(uploads.length, 2)
  for (const upload of uploads) {
    assert.match(upload.split('\n\n')[0], /retention-days: 1$/m)
  }
})

test('free text is published only if the repository variable says so', () => {
  const workflow = read('build-and-deploy.yml')
  const lines = workflow.match(/^.*PUBLISH_FREE_TEXT.*$/gm)
  assert.deepEqual(lines, ['          PUBLISH_FREE_TEXT: ${{ vars.IMPLPLAN_PUBLISH_FREE_TEXT }}'])
})
