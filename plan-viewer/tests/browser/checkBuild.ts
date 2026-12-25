import { globSync, readFileSync } from 'node:fs'

import { DIST_DIRECTORY } from '../../scripts/pages-server.mjs'

/** Without this check, every test would fail because it finds no plans. */
export default (): void => {
  const hasDemoPlans = globSync(`${DIST_DIRECTORY}/assets/*.js`).some((file) =>
    readFileSync(file, 'utf-8').includes('Paint the garden shed')
  )

  if (!hasDemoPlans) {
    throw new Error(
      'The build does not contain the demo plans. Run "npm run data:demo" and "npm run build" in the root of the repository first.'
    )
  }
}
