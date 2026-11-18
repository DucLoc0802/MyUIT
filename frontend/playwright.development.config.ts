import { defineConfig, devices } from '@playwright/test';

const existingServer = process.env.MYUIT_DEV_TEST_URL;
export default defineConfig({
  testDir: './e2e-development',
  workers: 1,
  retries: 0,
  timeout: 60000,
  reporter: 'list',
  use: {
    baseURL: existingServer ?? 'http://127.0.0.1:3411',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    {
      name: 'mobile',
      use: { ...devices['iPhone 13'], defaultBrowserType: 'chromium' },
    },
  ],
  // Next dev owns one checkout lock. Point at the owner's existing server when
  // one is running; never kill it or launch a competing instance.
  webServer: existingServer
    ? undefined
    : {
        command: 'npm run dev -- --hostname 127.0.0.1 --port 3411',
        url: 'http://127.0.0.1:3411',
        reuseExistingServer: false,
        timeout: 120000,
      },
});
