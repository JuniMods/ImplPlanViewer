#!/usr/bin/env node

const { requestJson, requestRawFile } = require('./github-api.js')
const { isExcludedPlan, parsePlanExclusions } = require('./plan-exclusions.js')
const { exitWithError } = require('./workflow-report.js')

const PLAN_DIRECTORY = 'implementation-plans'
const MARKDOWN_FILE_PATTERN = /\.(md|markdown)$/i
const TEMPLATE_FILENAME = 'template.md'
const COMMITS_PER_PAGE = 100

const looksBinary = (value) => value.includes('\u0000')

const parseRepositoryInput = (value) => {
  if (!value) {
    throw new Error('Repository is required (e.g. "JuniMods/ImplPlanViewer")')
  }

  if (typeof value === 'object') {
    return value.fullName || value.full_name || value.repository || value.name
  }

  if (typeof value !== 'string') {
    throw new Error('Repository must be a string or object')
  }

  try {
    const parsed = JSON.parse(value)
    return parseRepositoryInput(parsed)
  } catch {
    return value
  }
}

const describeMissingPlans = (listing) => {
  const folders = listing.filter((entry) => entry.type === 'dir').map((entry) => entry.name)
  return [
    `${PLAN_DIRECTORY}: No plan files found`,
    ...(folders.length > 0 ? [`Subfolders are not read: ${folders.join(', ')}`] : []),
  ].join('. ')
}

// Dates of the first and last commit. The commits API lists the newest first and does not follow
// renames, so a renamed plan starts again.
const fetchCommitDates = async (repository, filePath, token) => {
  let updatedAt
  let createdAt

  for (let page = 1; ; page += 1) {
    const commits = await requestJson(
      `/repos/${repository}/commits?path=${encodeURIComponent(filePath)}&per_page=${COMMITS_PER_PAGE}&page=${page}`,
      token
    )
    if (!Array.isArray(commits)) {
      throw new Error('GitHub returned no commits')
    }

    updatedAt ??= commits.at(0)?.commit.committer?.date
    createdAt = commits.at(-1)?.commit.committer?.date ?? createdAt
    if (commits.length < COMMITS_PER_PAGE) {
      return { createdAt, updatedAt }
    }
  }
}

// Runs after all contents are loaded, because a plan without dates is better than no plan. For the
// same reason the first error ends it: the next request would run into the same rate limit.
const addCommitDates = async ({ repository, files, warnings, token }) => {
  for (const file of files) {
    try {
      Object.assign(file, await fetchCommitDates(repository, file.path, token))
    } catch (error) {
      warnings.push(`${file.path} and later files have no dates: ${error.message}`)
      return
    }
  }
}

const fetchPlans = async (repositoryInput, options = {}) => {
  const token = options.token ?? process.env.GITHUB_TOKEN ?? ''
  const repository = parseRepositoryInput(repositoryInput ?? process.env.REPOSITORY)
  const contentsPath = `/repos/${repository}/contents`
  const exclusions = parsePlanExclusions(options.excludePlans ?? process.env.EXCLUDE_PLANS)

  // Discovery has just seen the directory. If it is gone now, the plans must not silently become 0.
  const entries = await requestJson(`${contentsPath}/${PLAN_DIRECTORY}`, token)
  if (!Array.isArray(entries)) {
    throw new Error(`${PLAN_DIRECTORY}/ not found or not accessible in ${repository}`)
  }

  // From here on excluded plans do not exist, so no message, count or request can reveal them.
  const listing = entries.filter((entry) => !isExcludedPlan(exclusions, repository, entry.name))
  const candidateFiles = listing.filter(
    (entry) =>
      entry.type === 'file' &&
      MARKDOWN_FILE_PATTERN.test(entry.name) &&
      entry.name.toLowerCase() !== TEMPLATE_FILENAME
  )

  /** @type {Record<string, any>[]} */
  const files = []
  // An error means that the plan is missing on the site, a warning that it is shown with gaps.
  const errors = []
  const warnings = candidateFiles.length === 0 ? [describeMissingPlans(listing)] : []

  for (const file of candidateFiles) {
    const content = await requestRawFile(`${contentsPath}/${encodeURIComponent(file.path)}`, token)

    if (content === null) {
      errors.push(`${file.path}: File not found`)
      continue
    }

    if (looksBinary(content)) {
      errors.push(`${file.path}: Binary file`)
      continue
    }

    files.push({
      path: file.path,
      name: file.name,
      sha: file.sha,
      size: file.size,
      content,
      htmlUrl: file.html_url,
    })
  }

  await addCommitDates({ repository, files, warnings, token })

  return {
    repository,
    files,
    validation: {
      errors,
      warnings,
    },
    metadata: {
      foundCount: candidateFiles.length,
      fileCount: files.length,
      totalBytes: files.reduce((sum, file) => sum + file.size, 0),
    },
  }
}

const runCli = async () => {
  const result = await fetchPlans()
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`)
}

if (require.main === module) {
  runCli().catch(exitWithError('Fetching plans failed'))
}

module.exports = {
  describeMissingPlans,
  fetchPlans,
  parseRepositoryInput,
}
