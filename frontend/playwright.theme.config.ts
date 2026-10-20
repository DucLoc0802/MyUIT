import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e-theme',
  workers: 1,
  retries: 0,
  timeout: 120000,
  expect: { timeout: 10000 },
  reporter: 'list',
  outputDir: '../.tools/dark-theme-results',
  use: { baseURL: 'http://127.0.0.1:3200', trace: 'retain-on-failure' },
  webServer: {
    command: 'npm run dev -- --hostname 127.0.0.1 --port 3200',
    url: 'http://127.0.0.1:3200',
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
    env: { NEXT_PUBLIC_DATA_MODE: 'api' },
  },
});
