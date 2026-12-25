const fs = require('node:fs')

const MAX_MESSAGES_PER_REPOSITORY = 100

const escapeData = (value) =>
  value.replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A')

const escapeProperty = (value) => escapeData(value).replaceAll(':', '%3A').replaceAll(',', '%2C')

// Uses stderr because the scripts print their result to stdout. The runner reads commands from both.
const annotate = (level, title, message) => {
  console.error(
    process.env.GITHUB_ACTIONS === 'true'
      ? `::${level} title=${escapeProperty(title)}::${escapeData(message)}`
      : `${title}: ${message}`
  )
}

const exitWithError = (title) => (error) => {
  annotate('error', title, error.message)
  process.exitCode = 1
}

// Messages contain file names and text from source repositories.
const escapeMarkdown = (value) =>
  value
    .replace(/\s+/g, ' ')
    .replace(/[&<>|`*_[\]\\]/g, (character) => `&#${character.charCodeAt(0)};`)

const describeStatus = ({ failed, plans, validation }) => {
  if (failed) {
    return '❌ failed'
  }
  if (plans.length === 0) {
    return '⚠️ no plans'
  }
  return validation.errors.length + validation.warnings.length > 0 ? '⚠️ incomplete' : '✅ ok'
}

const formatMessages = (messages) => {
  const hiddenCount = messages.length - MAX_MESSAGES_PER_REPOSITORY
  return [
    ...messages.slice(0, MAX_MESSAGES_PER_REPOSITORY),
    ...(hiddenCount > 0 ? [`- … and ${hiddenCount} more`] : []),
  ]
}

const appendSummary = (summary) => {
  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary, 'utf8')
  }
}

// Only for the summary of the job that parses the plans. The results of the job must not contain it.
const reportWithheldIssues = (repository, messages) => {
  if (messages.length > 0) {
    const lines = formatMessages(messages.map((message) => `- ⚠️ ${escapeMarkdown(message)}`))
    appendSummary(
      `### ${escapeMarkdown(repository)}: text that is not published\n\n${lines.join('\n')}\n`
    )
  }
}

const buildSummary = (outcomes) => {
  const lines = [
    '## Plans per repository',
    '',
    '| Repository | Status | Files found | Files loaded | Plans published | Errors | Warnings |',
    '| --- | --- | ---: | ---: | ---: | ---: | ---: |',
    ...outcomes.map((outcome) => {
      const { repository, plans, statistics, validation } = outcome
      const cells = [
        escapeMarkdown(repository.fullName),
        describeStatus(outcome),
        statistics.foundFiles ?? '–',
        statistics.loadedFiles ?? '–',
        plans.length,
        validation.errors.length,
        validation.warnings.length,
      ]
      return `| ${cells.join(' | ')} |`
    }),
  ]

  for (const { repository, validation } of outcomes) {
    const messages = [
      ...validation.errors.map((message) => `- ❌ ${escapeMarkdown(message)}`),
      ...validation.warnings.map((message) => `- ⚠️ ${escapeMarkdown(message)}`),
    ]
    if (messages.length === 0) {
      continue
    }

    lines.push('', `### ${escapeMarkdown(repository.fullName)}`, '', ...formatMessages(messages))
  }

  return `${lines.join('\n')}\n`
}

const reportOutcomes = (outcomes) => {
  for (const { repository, failed, plans, validation } of outcomes) {
    if (failed) {
      annotate('error', repository.fullName, validation.errors.join('; '))
    } else if (plans.length === 0) {
      annotate('warning', repository.fullName, 'No plans published. See the run summary.')
    } else if (validation.errors.length + validation.warnings.length > 0) {
      annotate(
        'warning',
        repository.fullName,
        `${validation.errors.length} plan file(s) not published, ${validation.warnings.length} warning(s). See the run summary.`
      )
    }
  }

  appendSummary(buildSummary(outcomes))
}

module.exports = {
  annotate,
  buildSummary,
  exitWithError,
  reportOutcomes,
  reportWithheldIssues,
}
