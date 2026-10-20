import { defineConfig, devices } from '@playwright/test';

const baseURL = process.env.CATALOG_BASE_URL ?? 'http://127.0.0.1:3200';
export default defineConfig({
  testDir: './e2e-catalog',
  outputDir: '../.tools/catalog-browser-results',
  workers: 1,
  retries: 0,
  timeout: 120000,
  expect: { timeout: 15000 },
  reporter: 'list',
  use: { baseURL, trace: 'retain-on-failure' },
  projects: [1440, 1366, 820, 390].flatMap((width) =>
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
