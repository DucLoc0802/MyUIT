import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: './e2e-api',
  testMatch: /uit-import\.spec\.ts|confirmation-lifecycle\.spec\.ts/,
  outputDir: '../.tools/uit-import/browser-results',
  workers: 1,
  retries: 0,
  timeout: 90000,
  expect: { timeout: 15000 },
  reporter: 'list',
  use: { baseURL: 'http://127.0.0.1:3200', trace: 'retain-on-failure' },
  projects: [
    {
      name: 'desktop-import',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1440, height: 1000 },
      },
    },
    {
      name: 'mobile-import',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 390, height: 844 },
      },
    },
  ],
});
