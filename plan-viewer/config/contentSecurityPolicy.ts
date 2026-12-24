import type { Plugin } from 'vite'

export interface ContentSecurityPolicyOptions {
  analytics?: boolean
}

export const buildContentSecurityPolicy = ({
  analytics = false,
}: ContentSecurityPolicyOptions = {}): string => {
  const directives: Record<string, string[]> = {
    'default-src': ["'self'"],
    'script-src': ["'self'"],
    'style-src': ["'self'"],
    'img-src': ["'self'", 'data:'],
    'font-src': ["'self'"],
    'connect-src': ["'self'"],
    'frame-src': ["'none'"],
    'object-src': ["'none'"],
    'base-uri': ["'none'"],
    'form-action': ["'self'"],
  }

  if (analytics) {
    const tagManager = 'https://*.googletagmanager.com'
    const googleAnalytics = 'https://*.google-analytics.com'

    directives['script-src'].push(tagManager)
    directives['img-src'].push(tagManager, googleAnalytics)
    directives['connect-src'].push(tagManager, googleAnalytics, 'https://*.analytics.google.com')
  }

  return Object.entries(directives)
    .map(([directive, sources]) => `${directive} ${sources.join(' ')}`)
    .join('; ')
}

/**
 * Adds the policy as a meta tag because GitHub Pages cannot send custom headers.
 * Build only: the dev server relies on inline scripts and a WebSocket.
 */
export const contentSecurityPolicyPlugin = (): Plugin => {
  let analytics = false

  return {
    name: 'content-security-policy',
    apply: 'build',
    configResolved(config) {
      analytics = String(config.env.VITE_ANALYTICS_ENABLED ?? '').toLowerCase() === 'true'
    },
    transformIndexHtml() {
      return [
        {
          tag: 'meta',
          attrs: {
            'http-equiv': 'Content-Security-Policy',
            content: buildContentSecurityPolicy({ analytics }),
          },
          injectTo: 'head-prepend',
        },
      ]
    },
  }
}
