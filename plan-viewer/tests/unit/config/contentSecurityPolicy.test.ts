import { afterEach, describe, expect, it, vi } from 'vitest'
import { resolveConfig, type HtmlTagDescriptor } from 'vite'

import {
  CONTENT_SECURITY_POLICY,
  contentSecurityPolicyPlugin,
} from '../../../config/contentSecurityPolicy'

const getDirective = (policy: string, name: string): string[] =>
  policy
    .split('; ')
    .map((directive) => directive.split(' '))
    .find(([directive]) => directive === name)
    ?.slice(1) ?? []

const transform = (): HtmlTagDescriptor[] =>
  (contentSecurityPolicyPlugin().transformIndexHtml as unknown as () => HtmlTagDescriptor[])()

describe('content security policy', () => {
  it('allows neither inline scripts and styles, eval nor external hosts', () => {
    const policy = CONTENT_SECURITY_POLICY

    expect(getDirective(policy, 'default-src')).toEqual(["'self'"])
    expect(getDirective(policy, 'script-src')).toEqual(["'self'"])
    expect(getDirective(policy, 'style-src')).toEqual(["'self'"])
    expect(getDirective(policy, 'font-src')).toEqual(["'self'"])
    expect(getDirective(policy, 'img-src')).toEqual(["'self'", 'data:'])
    expect(getDirective(policy, 'object-src')).toEqual(["'none'"])
    expect(policy).not.toMatch(/https?:/u)
  })

  it('adds the policy as the first tag of the app page', () => {
    expect(transform()).toEqual([
      {
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: CONTENT_SECURITY_POLICY },
        injectTo: 'head-prepend',
      },
    ])
  })
})

describe('build configuration', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('exposes no variables of the environment to the bundle', async () => {
    vi.stubEnv('VITE_GITHUB_TOKEN', 'dummy-token')

    const { env } = await resolveConfig({ logLevel: 'silent' }, 'build')

    expect(Object.keys(env).sort()).toEqual(['BASE_URL', 'DEV', 'MODE', 'PROD'])
  })

  it('adds the policy to builds but not to the dev server', async () => {
    const getPluginNames = async (command: 'build' | 'serve') =>
      (await resolveConfig({ logLevel: 'silent' }, command)).plugins.map(({ name }) => name)

    expect(await getPluginNames('build')).toContain('content-security-policy')
    expect(await getPluginNames('serve')).not.toContain('content-security-policy')
  })
})
