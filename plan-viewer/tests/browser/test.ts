import { expect, test as base } from '@playwright/test'

interface Options {
  /** For tests that break something on purpose. */
  allowsErrors: boolean
}

/** Every test also fails if the page reports an error, e.g. a violation of its security policy. */
export const test = base.extend<Options & { errors: string[] }>({
  allowsErrors: [false, { option: true }],
  errors: [
    async ({ page, allowsErrors }, use) => {
      const errors: string[] = []
      page.on('pageerror', (error) => errors.push(error.message))
      page.on('console', (message) => {
        // GitHub Pages answers a deep link with status 404 and the app, which is not an error here.
        if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) {
          errors.push(message.text())
        }
      })
      page.on('response', (response) => {
        if (!response.ok() && response.request().resourceType() !== 'document') {
          errors.push(`${response.status()} ${response.url()}`)
        }
      })

      await use(errors)

      if (!allowsErrors) {
        expect(errors).toEqual([])
      }
    },
    { auto: true },
  ],
})

export { expect }
