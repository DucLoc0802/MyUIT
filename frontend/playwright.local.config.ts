import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: './e2e-local',
  workers: 1,
  retries: 0,
  reporter: 'list',
  timeout: 60000,
  use: { baseURL: 'http://127.0.0.1:3410', trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    {
      name: 'mobile',
      use: { ...devices['iPhone 13'], defaultBrowserType: 'chromium' },
    },
  ],
  webServer:
    process.env.MYUIT_TEST_SERVER === '1'
      ? undefined
      : {
          command: 'npm run start -- --hostname 127.0.0.1 --port 3410',
          url: 'http://127.0.0.1:3410',
          reuseExistingServer: false,
          timeout: 120000,
        },
});
