// Plans that must not be published. The value is a secret, and logs, artifacts and the site are
// public. So nothing here may name an excluded plan, a part of the value or how many there are:
// GitHub masks only the complete value.
const ENTRY_PATTERN = /^([\w.-]+\/[\w.-]+)\s*:\s*(\d+(?:\s*,\s*\d+)*)$/
// Deliberately wider than the two documented forms, so `12 name.md` is held back as well.
const FILE_NUMBER_PATTERN = /^\d+/
// Messages of fetch-plans.js and parse-plans.js start with the path of the plan.
const MESSAGE_PATH_PATTERN = /^implementation-plans\/(.+)/s

const normalizeNumber = (digits) => digits.replace(/^0+(?=\d)/, '')

// `owner/repo:12,15; owner/other:3` becomes a map from repository to plan numbers.
const parsePlanExclusions = (value) => {
  const exclusions = new Map()
  if (!value?.trim()) {
    return exclusions
  }

  const entries = value.trim().replace(/;$/, '').split(';')
  for (const entry of entries) {
    const [, repository, numbers] = entry.trim().match(ENTRY_PATTERN) ?? []
    if (!repository) {
      throw new Error(
        'EXCLUDE_PLANS is invalid. Expected owner/name:number,number with ";" between repositories. The value is not shown because it is secret.'
      )
    }

    const key = repository.toLowerCase()
    const excluded = exclusions.get(key) ?? new Set()
    numbers.split(',').forEach((number) => excluded.add(normalizeNumber(number.trim())))
    exclusions.set(key, excluded)
  }
  return exclusions
}

const isExcludedPlan = (exclusions, repository, fileName) => {
  const digits = fileName.match(FILE_NUMBER_PATTERN)?.[0]
  return (
    digits !== undefined &&
    (exclusions.get(repository.toLowerCase())?.has(normalizeNumber(digits)) ?? false)
  )
}

// "Re-run failed jobs" combines new results with stored ones, which may be older than the exclusion.
const assertNoExcludedPlans = (exclusions, parsedResults) => {
  for (const { repository, plans = [], validation = {} } of parsedResults) {
    const messages = [...(validation.errors ?? []), ...(validation.warnings ?? [])]
    const fileNames = [...plans.map((plan) => plan.path), ...messages]
      .map((text) => text?.match(MESSAGE_PATH_PATTERN)?.[1])
      .filter(Boolean)

    if (fileNames.some((fileName) => isExcludedPlan(exclusions, repository, fileName))) {
      throw new Error(
        'The stored results do not match the current settings. Start a new run of this workflow instead of re-running jobs.'
      )
    }
  }
}

module.exports = {
  assertNoExcludedPlans,
  isExcludedPlan,
  parsePlanExclusions,
}
