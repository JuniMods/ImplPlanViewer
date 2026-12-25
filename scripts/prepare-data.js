#!/usr/bin/env node

// Runs all steps of the pipeline on this computer and writes the data for the app. The workflow
// calls the scripts one by one instead, because it loads the repositories in parallel jobs.
const { DEMO_REPOSITORIES, fetchDemoPlans } = require('./demo-repositories.js')
const { discoverRepositories } = require('./discover-repositories.js')
const { fetchPlans } = require('./fetch-plans.js')
const { evaluateRepositories, generateManifests } = require('./generate-manifests.js')
const { parsePlans } = require('./parse-plans.js')
const { validateManifests } = require('./validate-manifests.js')
const { annotate, exitWithError, reportOutcomes } = require('./workflow-report.js')

const DEFAULT_DATA_DIR = 'plan-viewer/src/data'

const prepareData = async ({ repositories, loadPlans, publishFreeText, outputDir }) => {
  const parsedResults = []
  for (const repository of repositories) {
    // Without a result, the repository counts as failed, like in the workflow.
    try {
      parsedResults.push(parsePlans(await loadPlans(repository), { publishFreeText }))
    } catch (error) {
      annotate('error', repository.fullName, error.message)
    }
  }

  const input = { repositories, parsedResults }
  reportOutcomes(evaluateRepositories(input))
  const { summary } = generateManifests({ ...input, outputDir })
  const { valid, errors } = validateManifests({ dataDir: outputDir })
  if (!valid) {
    throw new Error(errors.join('; '))
  }
  return summary
}

const runCli = async () => {
  const isDemo = process.argv.includes('--demo')
  const outputDir = process.env.MANIFEST_DATA_DIR || DEFAULT_DATA_DIR
  const { totalPlans, totalRepositories, failedRepositories } = await prepareData({
    repositories: isDemo ? DEMO_REPOSITORIES : (await discoverRepositories()).repositories,
    loadPlans: isDemo ? fetchDemoPlans : fetchPlans,
    // The demo shows all sections unless the setting says otherwise.
    publishFreeText: process.env.PUBLISH_FREE_TEXT
      ? process.env.PUBLISH_FREE_TEXT === 'true'
      : isDemo,
    outputDir,
  })
  console.log(
    `${outputDir}: ${totalPlans} plans, ${totalRepositories} repositories, ${failedRepositories} failed`
  )
}

if (require.main === module) {
  runCli().catch(exitWithError('Preparing the data failed'))
}

module.exports = {
  prepareData,
}
