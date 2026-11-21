import { defineConfig, devices } from '@playwright/test';
import { CURRENT_RELEASE } from './src/config/release-notes';
export default defineConfig({
  testDir: './e2e-local',
  testIgnore: '**/campus*.spec.ts',
  workers: 1,
  retries: 0,
  reporter: 'list',
  timeout: 60000,
  use: {
    baseURL: 'http://127.0.0.1:3410',
    trace: 'retain-on-failure',
    // Business regression scenarios start after the release announcement.
    // winter-release.spec.ts overrides this fixture to exercise actual first visits.
    storageState: {
      cookies: [],
      origins: [
        {
          origin: 'http://127.0.0.1:3410',
          localStorage: [
            {
              name: 'myuit:release-notes:v1',
              value: JSON.stringify({
                version: 1,
                suppressed: [CURRENT_RELEASE.id],
              }),
            },
            {
              name: 'myuit:seasonal:v1',
              value: JSON.stringify({
                version: 1,
                mode: 'off',
                snowfall: true,
                mascot: true,
              }),
            },
          ],
        },
      ],
    },
  },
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
