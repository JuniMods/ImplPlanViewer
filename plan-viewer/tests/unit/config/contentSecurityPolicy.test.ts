import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  resolveConfig,
  type HtmlTagDescriptor,
  type IndexHtmlTransformContext,
  type ResolvedConfig,
} from 'vite'

import {
  buildContentSecurityPolicy,
  contentSecurityPolicyPlugin,
} from '../../../config/contentSecurityPolicy'

const getDirective = (policy: string, name: string): string[] =>
  policy
    .split('; ')
    .map((directive) => directive.split(' '))
    .find(([directive]) => directive === name)
    ?.slice(1) ?? []

const transform = (path: string, env: Record<string, string> = {}): HtmlTagDescriptor[] => {
  const plugin = contentSecurityPolicyPlugin()
  const configResolved = plugin.configResolved as (config: ResolvedConfig) => void
  const transformIndexHtml = plugin.transformIndexHtml as unknown as (
    html: string,
    context: IndexHtmlTransformContext
  ) => HtmlTagDescriptor[]

  configResolved({ env } as unknown as ResolvedConfig)
  return transformIndexHtml('', { path, filename: path })
}

describe('content security policy', () => {
  it('allows neither inline scripts, eval nor external hosts by default', () => {
    const policy = buildContentSecurityPolicy()

    expect(getDirective(policy, 'default-src')).toEqual(["'self'"])
    expect(getDirective(policy, 'script-src')).toEqual(["'self'", "'wasm-unsafe-eval'"])
    expect(getDirective(policy, 'img-src')).toEqual(["'self'", 'data:'])
    expect(getDirective(policy, 'object-src')).toEqual(["'none'"])
    expect(policy).not.toMatch(/https?:/u)
  })

  it('adds the policy as the first tag of the app page', () => {
    expect(transform('/index.html')).toEqual([
      {
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: buildContentSecurityPolicy() },
        injectTo: 'head-prepend',
      },
    ])
  })

  it('leaves the Storybook page alone', () => {
    expect(transform('/iframe.html')).toEqual([])
  })

  it('allows the analytics hosts only when analytics is enabled', () => {
    const [tag] = transform('/index.html', { VITE_ANALYTICS_ENABLED: 'true' })
    const policy = String(tag.attrs?.content)

    expect(policy).toBe(buildContentSecurityPolicy({ analytics: true }))
    expect(getDirective(policy, 'script-src')).toContain('https://*.googletagmanager.com')
    expect(getDirective(policy, 'script-src')).not.toContain("'unsafe-inline'")
  })
})

describe('build configuration', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('exposes only the analytics variables to the bundle', async () => {
    vi.stubEnv('VITE_GITHUB_TOKEN', 'dummy-token')
    vi.stubEnv('VITE_ANALYTICS_MEASUREMENT_ID', 'G-123')

    const config = await resolveConfig({ logLevel: 'silent' }, 'build')

    expect(config.env.VITE_ANALYTICS_MEASUREMENT_ID).toBe('G-123')
    expect(config.env).not.toHaveProperty('VITE_GITHUB_TOKEN')
  })

  it('adds the policy to builds but not to the dev server', async () => {
    const getPluginNames = async (command: 'build' | 'serve') =>
      (await resolveConfig({ logLevel: 'silent' }, command)).plugins.map(({ name }) => name)

    expect(await getPluginNames('build')).toContain('content-security-policy')
    expect(await getPluginNames('serve')).not.toContain('content-security-policy')
  })
})
