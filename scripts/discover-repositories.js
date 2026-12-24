#!/usr/bin/env node

const DISCOVERY_MODES = new Set(['topic', 'org'])
const PLAN_DIRECTORY = 'implementation-plans'
const API_BASE_URL = 'https://api.github.com'
const FULL_NAME_PATTERN = /^[\w.-]+\/[\w.-]+$/

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const parseCsv = (value) =>
  (value ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)

const createHeaders = (token) => ({
  Accept: 'application/vnd.github+json',
  'User-Agent': 'impl-plan-viewer-discovery',
  ...(token ? { Authorization: `Bearer ${token}` } : {}),
})

const requestJson = async (url, token, options = {}) => {
  const { retries = 3 } = options
  let attempt = 0
  let waitMs = 500
  let lastError = null

  while (attempt < retries) {
    attempt += 1
    try {
      const response = await fetch(url, { headers: createHeaders(token) })
      if (response.ok) {
        return response.json()
      }

      if (response.status === 404) {
        return null
      }

      if ((response.status >= 500 || response.status === 429) && attempt < retries) {
        await delay(waitMs)
        waitMs *= 2
        continue
      }

      const body = await response.text()
      throw new Error(`GitHub API ${response.status}: ${body}`)
    } catch (error) {
      lastError = error
      if (attempt >= retries) {
        throw error
      }

      await delay(waitMs)
      waitMs *= 2
    }
  }

  throw lastError ?? new Error(`Failed request: ${url}`)
}

const isSameName = (left, right) => left.toLowerCase() === right.toLowerCase()

// Anything that is not clearly public counts as private.
const isPublic = (repository) =>
  repository.private === false && (repository.visibility ?? 'public') === 'public'

const normalizeRepository = (repository) => ({
  id: repository.id,
  name: repository.name,
  fullName: repository.full_name,
  description: repository.description,
  htmlUrl: repository.html_url,
  defaultBranch: repository.default_branch,
  private: !isPublic(repository),
  archived: Boolean(repository.archived),
  disabled: Boolean(repository.disabled),
  topics: Array.isArray(repository.topics) ? repository.topics : [],
  planCount: 0,
  updatedAt: repository.pushed_at ?? repository.updated_at,
})

const fetchTopicRepositories = async ({ token, org, topic }) => {
  if (!topic) {
    throw new Error('GITHUB_TOPIC is required in topic discovery mode')
  }

  const repositories = []
  let page = 1

  while (true) {
    const query = encodeURIComponent(`topic:${topic} org:${org} archived:false`)
    const data = await requestJson(
      `${API_BASE_URL}/search/repositories?q=${query}&per_page=100&page=${page}`,
      token
    )

    if (!Array.isArray(data?.items) || data.incomplete_results) {
      throw new Error('GitHub returned an incomplete repository search result')
    }

    repositories.push(...data.items)

    if (data.items.length < 100) {
      return repositories
    }

    page += 1
  }
}

const fetchOrgRepositories = async ({ token, org }) => {
  const repositories = []
  let page = 1

  while (true) {
    const data = await requestJson(
      `${API_BASE_URL}/orgs/${encodeURIComponent(org)}/repos?type=all&per_page=100&page=${page}`,
      token
    )

    if (!Array.isArray(data)) {
      throw new Error(
        `Could not list repositories of organization "${org}". Check GITHUB_ORG and the token.`
      )
    }

    repositories.push(...data)
    if (data.length < 100) {
      return repositories
    }

    page += 1
  }
}

const hasPlanDirectory = async ({ token, fullName }) => {
  const url = `${API_BASE_URL}/repos/${fullName}/contents/${PLAN_DIRECTORY}`
  const payload = await requestJson(url, token)

  if (payload === null) {
    return false
  }

  return Array.isArray(payload)
}

const matchesAny = (repository, entries) =>
  entries.some(
    (entry) => isSameName(entry, repository.full_name) || isSameName(entry, repository.name)
  )

const isApproved = (repository, allowPrivateRepos) =>
  allowPrivateRepos.some((entry) => isSameName(entry, repository.full_name))

// Workflow logs are public, so messages must never name a private repository that is not approved.
const applyRepositoryFilters = ({
  repositories,
  org,
  includeRepos,
  excludeRepos,
  allowPrivateRepos,
}) => {
  const candidates = repositories.filter(
    (repository) =>
      isSameName(repository.full_name.split('/')[0], org) &&
      !repository.archived &&
      !matchesAny(repository, excludeRepos)
  )
  const publishable = candidates.filter(
    (repository) => isPublic(repository) || isApproved(repository, allowPrivateRepos)
  )

  if (publishable.length < candidates.length) {
    console.warn('Skipped private repositories that are not listed in ALLOW_PRIVATE_REPOS')
  }

  const unmatched = includeRepos.filter(
    (entry) => !publishable.some((repository) => matchesAny(repository, [entry]))
  )
  if (unmatched.length > 0) {
    throw new Error(
      `INCLUDE_REPOS entries match no publishable repository: ${unmatched.join(', ')}`
    )
  }

  return includeRepos.length > 0
    ? publishable.filter((repository) => matchesAny(repository, includeRepos))
    : publishable
}

// Without this check an expired or missing token would silently drop approved repositories,
// because GitHub leaves private repositories it may not show out of its lists.
const assertApprovedRepositoriesVisible = async ({
  token,
  org,
  repositories,
  excludeRepos,
  allowPrivateRepos,
}) => {
  for (const fullName of allowPrivateRepos) {
    const [owner, name] = fullName.split('/')
    if (
      !isSameName(owner, org) ||
      matchesAny({ full_name: fullName, name }, excludeRepos) ||
      repositories.some((repository) => isSameName(repository.full_name, fullName))
    ) {
      continue
    }

    const repository = await requestJson(`${API_BASE_URL}/repos/${fullName}`, token)
    if (repository === null || !isSameName(repository.full_name, fullName)) {
      throw new Error(
        `Approved repository ${fullName} is not accessible. Check the token, or update ALLOW_PRIVATE_REPOS if it was renamed or deleted.`
      )
    }
  }
}

const discoverRepositories = async (options = {}) => {
  const token = options.token ?? process.env.GITHUB_TOKEN ?? ''
  const discoveryMode = (options.discoveryMode ?? process.env.DISCOVERY_MODE ?? 'org').toLowerCase()
  const org = options.org ?? process.env.GITHUB_ORG ?? ''
  const topic = options.topic ?? process.env.GITHUB_TOPIC ?? ''
  const includeRepos = options.includeRepos ?? parseCsv(process.env.INCLUDE_REPOS)
  const excludeRepos = options.excludeRepos ?? parseCsv(process.env.EXCLUDE_REPOS)
  const allowPrivateRepos = options.allowPrivateRepos ?? parseCsv(process.env.ALLOW_PRIVATE_REPOS)

  if (!DISCOVERY_MODES.has(discoveryMode)) {
    throw new Error(`Unsupported discovery mode "${discoveryMode}". Use "topic" or "org".`)
  }

  if (!org) {
    throw new Error('GITHUB_ORG is required')
  }

  if (!allowPrivateRepos.every((entry) => FULL_NAME_PATTERN.test(entry))) {
    throw new Error('ALLOW_PRIVATE_REPOS entries must have the form owner/name')
  }

  const fetchedRepositories =
    discoveryMode === 'topic'
      ? await fetchTopicRepositories({ token, org, topic })
      : await fetchOrgRepositories({ token, org })

  await assertApprovedRepositoriesVisible({
    token,
    org,
    repositories: fetchedRepositories,
    excludeRepos,
    allowPrivateRepos,
  })

  const filteredRepositories = applyRepositoryFilters({
    repositories: fetchedRepositories,
    org,
    includeRepos,
    excludeRepos,
    allowPrivateRepos,
  })

  const discovered = []
  for (const repository of filteredRepositories) {
    if (await hasPlanDirectory({ token, fullName: repository.full_name })) {
      discovered.push(normalizeRepository(repository))
    }
  }

  // An empty result would replace the published site with an empty one.
  if (discovered.length === 0) {
    throw new Error(`No publishable repository with an ${PLAN_DIRECTORY}/ directory found`)
  }

  discovered.sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))

  return {
    repositories: discovered,
    count: discovered.length,
  }
}

const writeActionOutputs = (result) => {
  if (!process.env.GITHUB_OUTPUT) {
    return
  }

  const content = [
    `count=${result.count}`,
    `repositories=${JSON.stringify(result.repositories)}`,
  ].join('\n')

  require('node:fs').appendFileSync(process.env.GITHUB_OUTPUT, `${content}\n`, 'utf8')
}

const runCli = async () => {
  const result = await discoverRepositories()
  writeActionOutputs(result)
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`)
}

if (require.main === module) {
  runCli().catch((error) => {
    console.error(error.message)
    process.exitCode = 1
  })
}

module.exports = {
  discoverRepositories,
  parseCsv,
}
