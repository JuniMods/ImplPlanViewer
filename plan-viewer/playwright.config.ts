import { defineConfig, devices } from '@playwright/test'

const PORT = 4174

/**
 * Tests of the finished build with the plans of `npm run data:demo`, on a server that answers like
 * GitHub Pages. The pull request checks only use Chromium, see the README for the other browsers.
 */
export default defineConfig({
  testDir: './tests/browser',
  outputDir: './reports/browser',
  globalSetup: './tests/browser/checkBuild.ts',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  // A test that only passes sometimes needs a fix, not another try.
  retries: 0,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${PORT}/ImplPlanViewer/`,
  },
  projects: [
    { name: 'chromium', use: devices['Desktop Chrome'] },
    { name: 'firefox', use: devices['Desktop Firefox'] },
    { name: 'webkit', use: devices['Desktop Safari'] },
  ],
  webServer: {
    command: `node ./scripts/pages-server.mjs ${PORT}`,
    url: `http://127.0.0.1:${PORT}/ImplPlanViewer/`,
    // Another process on this port could serve another build.
    reuseExistingServer: false,
  },
})
