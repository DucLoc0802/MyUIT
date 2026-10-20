import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e-study-resources',
  outputDir: '../.tools/study-resources-browser-results',
  workers: 1,
  retries: 0,
  timeout: 60000,
  expect: { timeout: 10000 },
  reporter: 'list',
  use: {
    baseURL: process.env.STUDY_RESOURCES_BASE_URL ?? 'http://127.0.0.1:3200',
    trace: 'retain-on-failure',
  },
  projects: [1440, 1366, 820, 390, 320].flatMap((width) =>
    (['light', 'dark'] as const).map((theme) => ({
      name: `${theme}-${width}`,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width, height: width < 600 ? 844 : 1000 },
        colorScheme: theme,
      },
    })),
  ),
});
