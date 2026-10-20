import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: './e2e-curriculum',
  outputDir: '../.tools/curriculum-browser-results',
  workers: 1,
  retries: 0,
  timeout: 120000,
  expect: { timeout: 15000 },
  reporter: 'list',
  use: { baseURL: 'http://127.0.0.1:3200', trace: 'retain-on-failure' },
  projects: [1440, 390].flatMap((width) =>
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
