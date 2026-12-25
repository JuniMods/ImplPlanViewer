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

test('excluded plans come from a secret and reach only the two steps that need them', () => {
  const workflow = read('build-and-deploy.yml')
  assert.equal(
    [...workflow.matchAll(/EXCLUDE_PLANS: \$\{\{ secrets\.IMPLPLAN_EXCLUDE_PLANS \}\}/g)].length,
    2
  )
  assert.doesNotMatch(workflow, /vars\.IMPLPLAN_EXCLUDE_PLANS/)
  for (const script of ['fetch-plans.js', 'collect-parsed-results.js']) {
    const step = workflow.split('\n\n').find((block) => block.includes(`node scripts/${script}`))
    assert.match(step ?? '', /EXCLUDE_PLANS: /, script)
  }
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

test('the site is only built after all checks passed, and only deployed after the build', () => {
  const workflow = read('build-and-deploy.yml')
  const getJob = (/** @type {string} */ name) =>
    workflow.split(/^(?= {2}[\w-]+:$)/m).find((job) => job.startsWith(`  ${name}:\n`)) ?? ''

  assert.match(getJob('checks'), /^ {4}uses: \.\/\.github\/workflows\/checks\.yml$/m)
  assert.match(getJob('build-app'), /^ {4}needs: \[checks, /m)
  // Because of `!cancelled()`, the job would otherwise also run after failed checks.
  assert.match(
    getJob('build-app'),
    /^ {4}if: \$\{\{ !cancelled\(\) && needs\.checks\.result == 'success' && [^|]+ \}\}$/m
  )
  assert.match(getJob('deploy'), /^ {4}needs: build-app$/m)
  assert.match(
    getJob('deploy'),
    /^ {4}if: \$\{\{ !cancelled\(\) && needs\.build-app\.result == 'success' \}\}$/m
  )
})

test('invented plans never reach the published site', () => {
  assert.doesNotMatch(read('build-and-deploy.yml'), /demo/i)
  assert.doesNotMatch(read('checks.yml'), /upload-|deploy-pages/)
})

test('a failed check cannot be ignored', () => {
  const commands = [...read('checks.yml').matchAll(/^ {8}run: (.+)$/gm)].map(([, run]) => run)
  for (const command of ['lint', 'format', 'test:pipeline', 'test:coverage', 'test:browser']) {
    assert.ok(commands.includes(`npm run ${command}`), command)
  }
  for (const file of fs.readdirSync(workflowDir)) {
    assert.doesNotMatch(read(file), /continue-on-error|\|\| true/, file)
  }
})

test('code from a pull request gets no secrets and no write access', () => {
  for (const file of fs.readdirSync(workflowDir)) {
    // Both would run with the rights of the main branch.
    assert.doesNotMatch(read(file), /pull_request_target|workflow_run/, file)
  }
  const checks = read('checks.yml')
  assert.match(checks, /^permissions:\n {2}contents: read\n\n/m)
  assert.equal([...checks.matchAll(/permissions:/g)].length, 1)
  assert.doesNotMatch(checks, /secrets\./)
})
