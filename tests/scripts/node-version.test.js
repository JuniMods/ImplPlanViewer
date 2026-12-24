const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const root = path.join(__dirname, '..', '..')
const read = (...segments) => fs.readFileSync(path.join(root, ...segments), 'utf8')

test('.nvmrc is the single source for the Node version', () => {
  const version = read('.nvmrc').trim()
  assert.match(version, /^\d+$/)

  for (const file of [['package.json'], ['plan-viewer', 'package.json']]) {
    assert.equal(JSON.parse(read(...file)).engines.node, `>=${version}`, file.join('/'))
  }

  const workflowDir = path.join(root, '.github', 'workflows')
  for (const file of fs.readdirSync(workflowDir)) {
    assert.doesNotMatch(read('.github', 'workflows', file), /node-version:/, file)
  }
})
