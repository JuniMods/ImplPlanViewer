const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const http = require('node:http')
const path = require('node:path')
const { spawn } = require('node:child_process')

const DISPATCH_URL = 'https://api.github.com/repos/JuniMods/ImplPlanViewer/dispatches'
const TOKEN = 'invented-token'

const readScript = () => {
  const workflow = fs.readFileSync(path.join(__dirname, '../../notify-plan-viewer.yml'), 'utf8')
  const script = workflow.split('run: |\n')[1].replace(/^ {10}/gm, '')
  assert.ok(script.includes(DISPATCH_URL))
  return script
}

// Runs the step like GitHub does, but against a local server that answers with the given statuses.
const notify = async (t, statuses) => {
  const requests = []
  const server = http.createServer(async (request, response) => {
    let body = ''
    for await (const chunk of request) {
      body += chunk
    }
    requests.push({ method: request.method, token: request.headers.authorization, body })
    response.writeHead(statuses[requests.length - 1] ?? 500)
    response.end(statuses[requests.length - 1] === 204 ? undefined : 'invented-answer')
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(undefined)))
  t.after(() => server.close())

  const { port } = /** @type {import('node:net').AddressInfo} */ (server.address())
  const script = readScript().replace(DISPATCH_URL, `http://127.0.0.1:${port}/`)
  const child = spawn('bash', ['-e', '-c', script], {
    env: {
      PATH: process.env.PATH,
      NO_PROXY: '*',
      PLAN_VIEWER_TOKEN: TOKEN,
      GITHUB_REPOSITORY: 'acme/garden',
    },
  })
  let output = ''
  child.stdout.on('data', (data) => (output += data))
  child.stderr.on('data', (data) => (output += data))
  const code = await new Promise((resolve) => child.on('close', resolve))

  assert.doesNotMatch(output, /invented-/)
  return { code, output, requests }
}

test('the notification names the source repository', async (t) => {
  const { code, output, requests } = await notify(t, [204])

  assert.equal(code, 0, output)
  assert.equal(output, '')
  assert.equal(requests.length, 1)
  assert.equal(requests[0].method, 'POST')
  assert.equal(requests[0].token, `Bearer ${TOKEN}`)
  assert.deepEqual(JSON.parse(requests[0].body), {
    event_type: 'plans_updated',
    client_payload: { repository: 'acme/garden' },
  })
})

test('the notification fails if GitHub rejects it, and logs only the status', async (t) => {
  for (const status of [401, 403, 404, 422]) {
    const { code, output } = await notify(t, [status])
    assert.equal(code, 1, output)
    assert.equal(output, `::error::GitHub rejected the event with HTTP status ${status}\n`)
  }
})

test('the notification is sent again after a temporary error', async (t) => {
  const { code, output, requests } = await notify(t, [503, 204])
  assert.equal(code, 0, output)
  assert.equal(requests.length, 2)
})
