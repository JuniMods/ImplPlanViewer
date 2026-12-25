#!/usr/bin/env node

const fs = require('node:fs')
const path = require('node:path')

const { assertNoExcludedPlans, parsePlanExclusions } = require('./plan-exclusions.js')
const { exitWithError } = require('./workflow-report.js')

const readJson = (filePath) => JSON.parse(fs.readFileSync(filePath, 'utf8'))

// `parsedDir` is missing if no repository produced a result.
const collectParsedResults = ({ discoveryFile, parsedDir }) => ({
  repositories: readJson(discoveryFile).repositories,
  parsedResults: fs.existsSync(parsedDir)
    ? fs
        .readdirSync(parsedDir)
        .filter((file) => file.endsWith('.json'))
        .map((file) => readJson(path.join(parsedDir, file)))
    : [],
})

const runCli = async () => {
  const [discoveryFile, parsedDir] = process.argv.slice(2)
  if (!discoveryFile || !parsedDir) {
    throw new Error('Usage: collect-parsed-results.js <discovery.json> <directory>')
  }

  // Also stops the publication if the value is invalid: failed fetch jobs alone would not.
  const exclusions = parsePlanExclusions(process.env.EXCLUDE_PLANS)
  const collected = collectParsedResults({ discoveryFile, parsedDir })
  assertNoExcludedPlans(exclusions, collected.parsedResults)

  process.stdout.write(`${JSON.stringify(collected)}\n`)
}

if (require.main === module) {
  runCli().catch(exitWithError('Collecting parsed plans failed'))
}

module.exports = {
  collectParsedResults,
}
