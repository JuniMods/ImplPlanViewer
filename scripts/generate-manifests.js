#!/usr/bin/env node

const fs = require('node:fs')
const path = require('node:path')

const { MANIFEST_VERSION } = require('../plan-viewer/src/utils/validators/manifest.ts')
const { exitWithError, reportOutcomes } = require('./workflow-report.js')

// The id keeps names like "a.b" and "a-b" apart.
const repositoryToFilename = ({ fullName, id }) =>
  `${fullName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')}-${id}-plans.json`

const isParsedResult = (result) =>
  typeof result?.repository === 'string' && Array.isArray(result.plans)

// Decides per discovered repository what gets published. A repository without a result failed in
// its fetch job. One broken repository or plan must not stop the others.
const evaluateRepositories = ({ repositories, parsedResults }) => {
  const resultsByRepository = new Map(
    (parsedResults ?? []).filter(isParsedResult).map((result) => [result.repository, result])
  )
  const seenPlanIds = new Set()

  return (repositories ?? []).map((repository) => {
    const result = resultsByRepository.get(repository.fullName)
    if (!result) {
      return {
        repository,
        failed: true,
        plans: [],
        validation: {
          errors: [
            'Plans could not be loaded. See the job of this repository in the workflow run.',
          ],
          warnings: [],
        },
        statistics: {},
      }
    }

    const errors = [...(result.validation?.errors ?? [])]
    const plans = result.plans.filter((plan) => {
      if (plan.id && seenPlanIds.has(plan.id)) {
        errors.push(`${plan.path ?? plan.id}: Plan id "${plan.id}" is already in use`)
        return false
      }
      seenPlanIds.add(plan.id)
      return true
    })

    return {
      repository,
      failed: false,
      plans,
      validation: { errors, warnings: result.validation?.warnings ?? [] },
      statistics: result.statistics ?? {},
    }
  })
}

// Publishing replaces the whole site, so it must never be replaced with an empty one.
const assertPublishable = (outcomes) => {
  if (!outcomes.some(({ plans }) => plans.length > 0)) {
    throw new Error('There are no plans to publish, so the published site stays as it is')
  }
}

const buildRepositoriesManifest = ({ outcomes, generatedAt }) => ({
  version: MANIFEST_VERSION,
  generatedAt,
  totalRepositories: outcomes.length,
  repositories: outcomes
    .map(({ repository, failed, plans }) => ({
      ...repository,
      planCount: plans.length,
      ...(failed ? { loadStatus: 'failed' } : {}),
    }))
    .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt)),
})

const buildRepoManifest = ({ outcome, generatedAt }) => {
  const { repository, failed, plans, validation } = outcome
  const hasIssues = validation.errors.length + validation.warnings.length > 0

  return {
    repository: repository.fullName,
    generatedAt,
    ...(failed ? { loadStatus: 'failed' } : {}),
    ...(hasIssues ? { validation } : {}),
    totalPlans: plans.length,
    plans: [...plans].sort((left, right) => {
      const leftNumber = Number(left.number ?? 0)
      const rightNumber = Number(right.number ?? 0)
      return (
        leftNumber - rightNumber ||
        String(left.title ?? '').localeCompare(String(right.title ?? ''))
      )
    }),
  }
}

const generateManifests = ({ repositories, parsedResults, outputDir = 'plan-viewer/src/data' }) => {
  const outcomes = evaluateRepositories({ repositories, parsedResults })
  assertPublishable(outcomes)

  const generatedAt = new Date().toISOString()
  const writtenFiles = []
  const writeManifest = (fileName, manifest) => {
    const filePath = path.join(outputDir, fileName)
    fs.writeFileSync(filePath, JSON.stringify(manifest, null, 2), 'utf8')
    writtenFiles.push(filePath)
  }

  fs.mkdirSync(outputDir, { recursive: true })
  writeManifest('repositories.json', buildRepositoriesManifest({ outcomes, generatedAt }))
  for (const outcome of outcomes) {
    writeManifest(
      repositoryToFilename(outcome.repository),
      buildRepoManifest({ outcome, generatedAt })
    )
  }

  // Plans of a repository that is gone must not stay in the data of the app.
  const currentFiles = new Set(writtenFiles.map((filePath) => path.basename(filePath)))
  for (const file of fs.readdirSync(outputDir)) {
    if (file.endsWith('-plans.json') && !currentFiles.has(file)) {
      fs.rmSync(path.join(outputDir, file))
    }
  }

  return {
    generatedAt,
    writtenFiles,
    summary: {
      totalRepositories: outcomes.length,
      failedRepositories: outcomes.filter(({ failed }) => failed).length,
      totalPlans: outcomes.reduce((sum, { plans }) => sum + plans.length, 0),
    },
  }
}

const parseInput = async () => {
  const stdinPayload = await new Promise((resolve) => {
    let input = ''
    process.stdin.setEncoding('utf8')
    process.stdin.on('data', (chunk) => {
      input += chunk
    })
    process.stdin.on('end', () => resolve(input.trim()))
    process.stdin.on('error', () => resolve(''))
  })

  const raw = process.env.MANIFEST_INPUT || stdinPayload
  if (!raw) {
    throw new Error('Input payload required via MANIFEST_INPUT or stdin')
  }

  return JSON.parse(raw)
}

const runCli = async () => {
  const input = await parseInput()
  // Report first, so the summary also explains a run that publishes nothing.
  reportOutcomes(evaluateRepositories(input))
  const outputDir = process.env.MANIFEST_DATA_DIR || undefined
  process.stdout.write(`${JSON.stringify(generateManifests({ ...input, outputDir }), null, 2)}\n`)
}

if (require.main === module) {
  runCli().catch(exitWithError('Generating manifests failed'))
}

module.exports = {
  evaluateRepositories,
  generateManifests,
  repositoryToFilename,
}
