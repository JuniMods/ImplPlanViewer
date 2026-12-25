#!/usr/bin/env node

// TypeScript without a build step: Node removes the types. The files have no dependencies, so the
// workflow parses plans without `npm ci`.
const { parsePlan } = require('../plan-viewer/src/utils/parsers/planParser.ts')
const { formatIssue } = require('../plan-viewer/src/utils/validators/checks.ts')
const { checkPlan } = require('../plan-viewer/src/utils/validators/plan.ts')
const { exitWithError, reportWithheldIssues } = require('./workflow-report.js')

// Links use the number only if it is unique.
const reportDuplicateNumbers = (plans) => {
  const plansByNumber = Map.groupBy(plans, (plan) => plan.number)
  plansByNumber.delete(0)

  for (const [number, samePlans] of plansByNumber) {
    for (const plan of samePlans.length > 1 ? samePlans : []) {
      plan.validationIssues.push(`Plan number ${number} is used by ${samePlans.length} files`)
    }
  }
}

/**
 * `validation` and `metadata` come from fetch-plans.js and are passed on with the results.
 * Artifacts, manifests and the site are made from the result. So it leaves out what the parser says
 * about withheld text and hands it only to `onWithheldIssues`.
 *
 * @param {{
 *   repository: string
 *   files: any[]
 *   validation?: { errors?: string[], warnings?: string[] }
 *   metadata?: { foundCount?: number }
 * }} input
 * @param {{ publishFreeText?: boolean, onWithheldIssues?: (message: string) => void }} [options]
 */
const parsePlans = (
  { repository, files, validation = {}, metadata = {} },
  { publishFreeText = false, onWithheldIssues = () => {} } = {}
) => {
  if (!repository || !Array.isArray(files)) {
    throw new Error('parsePlans requires { repository, files[] } input')
  }

  const plans = []
  const errors = [...(validation.errors ?? [])]
  const warnings = [...(validation.warnings ?? [])]

  for (const file of files) {
    if (!file || [file.content, file.path, file.name].some((value) => typeof value !== 'string')) {
      errors.push(`${file?.path ?? 'Unknown file'}: Invalid file payload`)
      continue
    }

    // A plan that breaks the contract would stop the publication of all repositories later.
    try {
      const { withheldIssues, ...plan } = parsePlan({ ...file, repository }, { publishFreeText })
      const issues = checkPlan(plan)
      if (issues.length > 0) {
        throw new Error(issues.map(formatIssue).join('; '))
      }
      plans.push(plan)
      if (withheldIssues.length > 0) {
        onWithheldIssues(`${file.path}: ${withheldIssues.join('; ')}`)
      }
    } catch (error) {
      errors.push(`${file.path}: ${error.message}`)
    }
  }

  plans.sort((left, right) => left.number - right.number || left.title.localeCompare(right.title))
  reportDuplicateNumbers(plans)
  for (const { path, validationIssues } of plans) {
    if (validationIssues.length > 0) {
      warnings.push(`${path}: ${validationIssues.join('; ')}`)
    }
  }

  return {
    repository,
    plans,
    validation: {
      errors,
      warnings,
    },
    statistics: {
      foundFiles: metadata.foundCount ?? files.length,
      loadedFiles: files.length,
      totalPlans: plans.length,
    },
  }
}

const parseInput = (raw) => {
  if (!raw) {
    throw new Error('Input payload is required via PARSE_INPUT or stdin')
  }

  try {
    return JSON.parse(raw)
  } catch {
    // The original message quotes the input, and the workflow log is public.
    throw new Error('Input payload is not valid JSON')
  }
}

const runCli = async () => {
  const stdin = await new Promise((resolve) => {
    let input = ''
    process.stdin.setEncoding('utf8')
    process.stdin.on('data', (chunk) => {
      input += chunk
    })
    process.stdin.on('end', () => resolve(input.trim()))
    process.stdin.on('error', () => resolve(''))
  })

  const raw = process.env.PARSE_INPUT || stdin
  const payload = parseInput(raw)
  // The site is public, so anything but `true` withholds the free text.
  const publishFreeText = process.env.PUBLISH_FREE_TEXT === 'true'
  const withheldIssues = []
  const result = parsePlans(payload, {
    publishFreeText,
    onWithheldIssues: (message) => withheldIssues.push(message),
  })
  reportWithheldIssues(result.repository, withheldIssues)
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`)
}

if (require.main === module) {
  runCli().catch(exitWithError('Parsing plans failed'))
}

module.exports = {
  parsePlans,
}
