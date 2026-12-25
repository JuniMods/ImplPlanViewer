const test = require('node:test')
const assert = require('node:assert/strict')
const { spawn } = require('node:child_process')
const fs = require('node:fs')
const http = require('node:http')
const os = require('node:os')
const path = require('node:path')

const { FREE_TEXTS, PLAN_CONTENT } = require('./support/plans.js')

const rootDir = path.join(__dirname, '../..')

// The fetch jobs run without `npm ci`, so the scripts run from a copy without node_modules.
const installDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pipeline-scripts-'))
for (const entry of ['scripts', 'plan-viewer/src', 'plan-viewer/package.json']) {
  fs.cpSync(path.join(rootDir, entry), path.join(installDir, entry), { recursive: true })
}
test.after(() => fs.rmSync(installDir, { recursive: true, force: true }))

// GitHub answers requests without it as if a private repository did not exist.
const TOKEN = 'token-of-the-test'

const createRepository = (id, name) => ({
  id,
  name,
  full_name: `acme/${name}`,
  description: `Everything about ${name}`,
  html_url: `https://github.com/acme/${name}`,
  default_branch: 'trunk',
  private: false,
  archived: false,
  disabled: false,
  topics: ['outdoor'],
  pushed_at: `2026-01-0${id}T00:00:00Z`,
})

// `plansByRepository` maps a repository name to file names, a trailing slash marks a folder.
// `brokenRepositories` can be listed, but not read. `excludePlans` is the value of the secret.
const startGitHub = async (
  t,
  { plansByRepository, brokenRepositories = [], content = PLAN_CONTENT }
) => {
  const names = Object.keys(plansByRepository)
  const server = http.createServer((request, response) => {
    const { pathname } = new URL(request.url ?? '/', 'http://localhost')
    const [, name, file] =
      decodeURIComponent(pathname).match(
        /^\/repos\/acme\/([^/]+)\/contents\/implementation-plans(?:\/(.+))?$/
      ) ?? []

    if (request.headers.authorization !== `Bearer ${TOKEN}`) {
      response.writeHead(404).end('{"message":"Not Found"}')
    } else if (pathname === '/orgs/acme/repos') {
      response.end(JSON.stringify(names.map((entry, index) => createRepository(index + 1, entry))))
    } else if (file && brokenRepositories.includes(name)) {
      response.writeHead(403).end('{"message":"Resource not accessible"}')
    } else if (file) {
      response.end(content)
    } else if (name) {
      response.end(
        JSON.stringify(
          plansByRepository[name].map((entry) => ({
            type: entry.endsWith('/') ? 'dir' : 'file',
            name: entry.replace(/\/$/, ''),
            path: `implementation-plans/${entry}`,
            sha: 'same',
            size: content.length,
            html_url: `https://github.com/acme/${name}/blob/main/implementation-plans/${entry}`,
          }))
        )
      )
    } else if (pathname.endsWith('/commits')) {
      response.end(JSON.stringify([{ commit: { committer: { date: '2026-01-02T00:00:00Z' } } }]))
    } else {
      response.writeHead(404).end('{}')
    }
  })
  await new Promise((/** @type {(value?: unknown) => void} */ resolve) =>
    server.listen(0, '127.0.0.1', resolve)
  )
  t.after(() => server.close())
  const { port } = /** @type {import('node:net').AddressInfo} */ (server.address())
  return `http://127.0.0.1:${port}`
}

/**
 * @param {string} cwd
 * @param {string} script
 * @param {{ args?: string[], env?: Record<string, string>, input?: string }} [options]
 */
const runScript = (cwd, script, { args = [], env = {}, input = '' } = {}) =>
  new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(installDir, 'scripts', script), ...args], {
      cwd,
      env: { PATH: process.env.PATH, ...env },
    })
    let stdout = ''
    let stderr = ''
    child.stdout.on('data', (chunk) => (stdout += chunk))
    child.stderr.on('data', (chunk) => (stderr += chunk))
    child.on('error', reject)
    child.on('close', (status) => resolve({ status, stdout, stderr }))
    child.stdin.end(input)
  })

// Runs the scripts in the order of build-and-deploy.yml. `artifacts` stands for the folder that
// download-artifact fills.
const runPipeline = async (t, github, { parseEnv = {} } = {}) => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'pipeline-'))
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }))
  const GITHUB_API_URL = await startGitHub(t, github)
  const summaryFile = path.join(cwd, 'summary.md')
  // Every job has its own summary.
  const parseSummaryFile = path.join(cwd, 'parse-summary.md')
  const artifacts = path.join(cwd, 'parsed')

  const discovery = await runScript(cwd, 'discover-repositories.js', {
    env: { GITHUB_API_URL, GITHUB_ORG: 'acme', GITHUB_TOKEN: TOKEN },
  })
  assert.equal(discovery.status, 0, discovery.stderr)
  fs.writeFileSync(path.join(cwd, 'discovery.json'), discovery.stdout)

  const failedJobs = []
  // Everything that ends up in public logs and artifacts
  const logs = []
  for (const repository of JSON.parse(discovery.stdout).repositories) {
    const fetched = await runScript(cwd, 'fetch-plans.js', {
      env: {
        GITHUB_API_URL,
        GITHUB_TOKEN: TOKEN,
        REPOSITORY: JSON.stringify(repository),
        EXCLUDE_PLANS: github.excludePlans ?? '',
      },
    })
    if (fetched.status !== 0) {
      failedJobs.push(repository.fullName)
      continue
    }
    const parsed = await runScript(cwd, 'parse-plans.js', {
      input: fetched.stdout,
      env: { GITHUB_STEP_SUMMARY: parseSummaryFile, ...parseEnv },
    })
    assert.equal(parsed.status, 0, parsed.stderr)
    fs.mkdirSync(artifacts, { recursive: true })
    fs.writeFileSync(path.join(artifacts, `parsed-${repository.id}.json`), parsed.stdout)
    logs.push(fetched.stderr, parsed.stderr)
  }

  const collected = await runScript(cwd, 'collect-parsed-results.js', {
    args: ['discovery.json', 'parsed'],
    env: { EXCLUDE_PLANS: github.excludePlans ?? '' },
  })
  assert.equal(collected.status, 0, collected.stderr)
  const generated = await runScript(cwd, 'generate-manifests.js', {
    input: collected.stdout,
    env: { GITHUB_ACTIONS: 'true', GITHUB_STEP_SUMMARY: summaryFile },
  })
  const dataDir = path.join(cwd, 'plan-viewer/src/data')
  const summary = fs.readFileSync(summaryFile, 'utf8')
  const parseSummary = fs.existsSync(parseSummaryFile)
    ? fs.readFileSync(parseSummaryFile, 'utf8')
    : ''
  const files = [artifacts, dataDir]
    .filter((directory) => fs.existsSync(directory))
    .flatMap((directory) => fs.readdirSync(directory).map((file) => path.join(directory, file)))
    .map((file) => fs.readFileSync(file, 'utf8'))
  // Everything except the summaries
  const output = [
    ...logs,
    ...files,
    collected.stdout,
    collected.stderr,
    generated.stdout,
    generated.stderr,
  ].join('\n')

  return {
    dataDir,
    failedJobs,
    generated,
    output,
    parseSummary,
    published: [output, summary, parseSummary].join('\n'),
    summary,
    validate: () => runScript(cwd, 'validate-manifests.js'),
  }
}

test('publishes several repositories although one of them fails', async (t) => {
  const { dataDir, failedJobs, generated, summary, validate } = await runPipeline(t, {
    plansByRepository: {
      'a.b': ['001_first.md', '002_copy_of_first.md'],
      'a-b': ['1-implementation-plan-shed.md'],
      broken: ['001_unreachable.md'],
    },
    brokenRepositories: ['broken'],
  })

  assert.deepEqual(failedJobs, ['acme/broken'])
  assert.equal(generated.status, 0, generated.stderr)
  assert.match(generated.stderr, /^::error title=acme\/broken::Plans could not be loaded/m)
  assert.match(summary, /\| acme\/broken \| ❌ failed \|/)

  const { repositories } = JSON.parse(
    fs.readFileSync(path.join(dataDir, 'repositories.json'), 'utf8')
  )
  // The repository with the latest push comes first.
  assert.deepEqual(
    repositories.map(({ fullName, planCount, loadStatus }) => [fullName, planCount, loadStatus]),
    [
      ['acme/broken', 0, 'failed'],
      ['acme/a-b', 1, undefined],
      ['acme/a.b', 2, undefined],
    ]
  )
  assert.deepEqual(repositories[1], {
    id: 2,
    name: 'a-b',
    fullName: 'acme/a-b',
    description: 'Everything about a-b',
    htmlUrl: 'https://github.com/acme/a-b',
    defaultBranch: 'trunk',
    private: false,
    archived: false,
    disabled: false,
    topics: ['outdoor'],
    planCount: 1,
    updatedAt: '2026-01-02T00:00:00Z',
  })

  const { plans } = JSON.parse(fs.readFileSync(path.join(dataDir, 'acme-a-b-2-plans.json'), 'utf8'))
  assert.equal(plans[0].number, 1)
  assert.equal(plans[0].updatedAt, '2026-01-02T00:00:00Z')
  assert.equal(plans[0].rollout, '- Invite the neighbours.')

  const validation = await validate()
  assert.equal(validation.status, 0, validation.stdout)
})

test('publishes nothing if every repository fails', async (t) => {
  const { dataDir, generated, summary } = await runPipeline(t, {
    plansByRepository: { one: ['001_a.md'], two: ['001_b.md'] },
    brokenRepositories: ['one', 'two'],
  })

  assert.equal(generated.status, 1)
  assert.match(generated.stderr, /the published site stays as it is/)
  assert.match(summary, /\| acme\/one \| ❌ failed \|/)
  assert.equal(fs.existsSync(dataDir), false)
})

test('publishes nothing if no repository has plan files, although nothing failed', async (t) => {
  const { dataDir, failedJobs, generated, summary } = await runPipeline(t, {
    plansByRepository: { moved: ['done/', 'open/'], template: ['TEMPLATE.md'] },
  })

  assert.deepEqual(failedJobs, [])
  assert.equal(generated.status, 1)
  assert.match(generated.stderr, /the published site stays as it is/)
  assert.match(summary, /\| acme\/moved \| ⚠️ no plans \|/)
  assert.match(summary, /Subfolders are not read: done, open/)
  assert.equal(fs.existsSync(dataDir), false)
})

test('excluded plans appear in no public output', async (t) => {
  const { dataDir, generated, summary, validate } = await runPipeline(t, {
    plansByRepository: {
      garden: ['001_shed.md', '012_secret.md', '15-implementation-plan-secret.md'],
      kitchen: ['3-implementation-plan-secret.md'],
    },
    excludePlans: 'Acme/Garden:12,15; acme/kitchen:3',
  })

  assert.equal(generated.status, 0, generated.stderr)
  assert.match(summary, /\| acme\/garden \| \S+ \S+ \| 1 \| 1 \| 1 \|/)
  assert.match(summary, /\| acme\/kitchen \| ⚠️ no plans \| 0 \| 0 \| 0 \|/)

  // Summary, discovery, parsed results and manifests
  const workDir = path.resolve(dataDir, '../../..')
  const files = fs
    .readdirSync(workDir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => fs.readFileSync(path.join(entry.parentPath, entry.name), 'utf8'))
  assert.equal(files.length, 7)
  assert.doesNotMatch([...files, generated.stdout, generated.stderr].join('\n'), /secret|exclu/i)

  const validation = await validate()
  assert.equal(validation.status, 0, validation.stdout)
})

test('publishes nothing if every plan is excluded', async (t) => {
  const { dataDir, generated } = await runPipeline(t, {
    plansByRepository: { garden: ['012_secret.md'] },
    excludePlans: 'acme/garden:12',
  })

  assert.equal(generated.status, 1)
  assert.match(generated.stderr, /the published site stays as it is/)
  assert.equal(fs.existsSync(dataDir), false)
})

test('publishes a repository without plan files next to others, with a warning', async (t) => {
  const { dataDir, generated, summary, validate } = await runPipeline(t, {
    plansByRepository: { full: ['001_a.md'], moved: ['done/'] },
  })

  assert.equal(generated.status, 0, generated.stderr)
  assert.match(generated.stderr, /^::warning title=acme\/moved::No plans published/m)
  assert.match(summary, /\| acme\/moved \| ⚠️ no plans \|/)

  const manifest = JSON.parse(
    fs.readFileSync(path.join(dataDir, 'acme-moved-2-plans.json'), 'utf8')
  )
  assert.equal(manifest.totalPlans, 0)
  assert.match(manifest.validation.warnings[0], /No plan files found/)

  const validation = await validate()
  assert.equal(validation.status, 0, validation.stdout)
})

test('free text appears in no output, unless it is switched on', async (t) => {
  const github = { plansByRepository: { garden: ['001_shed.md', 'ideas.md'] } }

  const withheld = await runPipeline(t, github)
  assert.equal(withheld.generated.status, 0, withheld.generated.stderr)
  assert.equal((await withheld.validate()).status, 0)
  assert.match(withheld.published, /Invite the neighbours\./)
  for (const text of FREE_TEXTS) {
    assert.ok(!withheld.published.includes(text), text)
  }

  const complete = await runPipeline(t, github, { parseEnv: { PUBLISH_FREE_TEXT: 'true' } })
  assert.equal(complete.generated.status, 0, complete.generated.stderr)
  assert.equal((await complete.validate()).status, 0)
  for (const text of FREE_TEXTS) {
    assert.ok(complete.published.includes(text), text)
  }
})

test('only the summary of the parse job says something about withheld text', async (t) => {
  const { generated, output, parseSummary, summary, validate } = await runPipeline(t, {
    plansByRepository: { garden: ['001_shed.md'] },
    content: `${PLAN_CONTENT.replace(
      '## Success Criteria',
      '## Success Criteria\n**Notes**\n- [ ] Hidden task\n\n## Success Criteria'
    )}\n## Hidden heading\nText`,
  })

  assert.equal(generated.status, 0, generated.stderr)
  assert.equal((await validate()).status, 0)
  assert.match(parseSummary, /^### acme\/garden: text that is not published$/m)
  assert.match(
    parseSummary,
    /001&#95;shed\.md: Sections not shown .*: 1; Free text .*: 1; Progress/
  )
  assert.doesNotMatch(parseSummary, /Hidden/)

  assert.match(output, /"validationIssues"/)
  assert.doesNotMatch(
    `${output}${summary}`,
    /withheldIssues|unknown heading|Free text|Progress unknown|Hidden/i
  )
})
