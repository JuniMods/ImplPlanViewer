#!/usr/bin/env node

const fs = require('node:fs')
const path = require('node:path')

const { formatIssue } = require('../plan-viewer/src/utils/validators/checks.ts')
const {
  MANIFEST_VERSION,
  checkRepoPlansManifest,
  checkRepositoriesManifest,
} = require('../plan-viewer/src/utils/validators/manifest.ts')
const { repositoryToFilename } = require('./generate-manifests.js')

const readJson = (filePath) => JSON.parse(fs.readFileSync(filePath, 'utf8'))

const validateManifests = ({ dataDir = 'plan-viewer/src/data' } = {}) => {
  const errors = []
  const warnings = []

  const repositoriesPath = path.join(dataDir, 'repositories.json')
  if (!fs.existsSync(repositoriesPath)) {
    return {
      valid: false,
      errors: ['repositories.json not found'],
      warnings,
    }
  }

  const repositoriesManifest = readJson(repositoriesPath)
  const repositoriesIssues = checkRepositoriesManifest(repositoriesManifest)
  if (repositoriesIssues.length > 0) {
    // Without a reliable list there is nothing to compare the other files with.
    return {
      valid: false,
      errors: repositoriesIssues.map((issue) => `repositories.json: ${formatIssue(issue)}`),
      warnings,
    }
  }
  if (repositoriesManifest.version !== MANIFEST_VERSION) {
    errors.push(`repositories.json: version must be ${MANIFEST_VERSION}`)
  }

  const referencedFiles = new Set(['repositories.json'])

  for (const repository of repositoriesManifest.repositories) {
    const fileName = repositoryToFilename(repository)
    const repoManifestPath = path.join(dataDir, fileName)
    referencedFiles.add(fileName)

    if (!fs.existsSync(repoManifestPath)) {
      errors.push(`Missing repository manifest file: ${fileName}`)
      continue
    }

    const repoManifest = readJson(repoManifestPath)
    const issues = checkRepoPlansManifest(repoManifest)
    if (issues.length > 0) {
      errors.push(...issues.map((issue) => `${fileName}: ${formatIssue(issue)}`))
      continue
    }

    if (repoManifest.repository !== repository.fullName) {
      errors.push(`${fileName}: repository field mismatch`)
    }
    if (repoManifest.loadStatus !== repository.loadStatus) {
      errors.push(`${fileName}: loadStatus does not match repositories.json`)
    }
    if (repository.loadStatus === 'failed' && repoManifest.plans.length > 0) {
      errors.push(`${fileName}: failed repository must not have plans`)
    }
    if (repository.planCount !== repoManifest.totalPlans) {
      errors.push(`${fileName}: repository planCount does not match totalPlans`)
    }
    for (const plan of repoManifest.plans) {
      if (plan.repository !== repository.fullName) {
        errors.push(`${fileName}: ${plan.id} belongs to ${plan.repository}`)
      }
    }
  }

  if (fs.existsSync(dataDir)) {
    const allJsonFiles = fs.readdirSync(dataDir).filter((entry) => entry.endsWith('.json'))
    for (const file of allJsonFiles) {
      if (!referencedFiles.has(file)) {
        warnings.push(`Orphaned manifest file detected: ${file}`)
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  }
}

const runCli = () => {
  const dataDir = process.env.MANIFEST_DATA_DIR || process.argv[2] || 'plan-viewer/src/data'
  const result = validateManifests({ dataDir })
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`)
  if (!result.valid) {
    process.exitCode = 1
  }
}

if (require.main === module) {
  runCli()
}

module.exports = {
  validateManifests,
}
