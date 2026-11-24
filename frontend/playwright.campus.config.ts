import base from './playwright.local.config';
import { defineConfig, devices } from '@playwright/test';
const origin = process.env.MYUIT_TEST_BASE_URL || 'http://127.0.0.1:3410';
export default defineConfig({
  ...base,
  testMatch: ['campus.spec.ts', 'campus-touch.spec.ts'],
  outputDir: '../.tools/campus-phase1/browser-results',
  testIgnore: [],
  timeout: 90000,
  use: {
    ...base.use,
    baseURL: origin,
    storageState: {
      cookies: [],
      origins: [
        {
          origin,
          localStorage: [
            ...(typeof base.use?.storageState === 'object'
              ? base.use.storageState.origins[0]!.localStorage
              : []),
            { name: 'myuit.glass-workspace.v1', value: 'off' },
          ],
        },
      ],
    },
    serviceWorkers: 'block',
    launchOptions: { args: ['--enable-unsafe-swiftshader'] },
  },
  projects: [
    { name: 'campus-chromium', use: { ...devices['Desktop Chrome'] } },
  ],
});
