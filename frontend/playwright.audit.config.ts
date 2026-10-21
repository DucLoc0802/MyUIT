import { defineConfig, devices } from '@playwright/test';

const representative =
  /audit\.spec|account\.spec|v1-workspace\.spec|confirmation-lifecycle\.spec|weekly-calendar\.spec|academic-profile\.spec|auth-settings\.spec/;
export default defineConfig({
  testDir: './e2e-api',
  outputDir: '../.tools/audit/browser-results',
  workers: 1,
  retries: 0,
  timeout: 90000,
  expect: { timeout: 15000 },
  reporter: 'list',
  use: { baseURL: 'http://127.0.0.1:3200', trace: 'off', actionTimeout: 15000 },
  projects: [
    {
      name: 'audit-desktop',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1440, height: 1000 },
      },
    },
    {
      name: 'audit-tablet',
      testMatch: representative,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 820, height: 1180 },
      },
    },
    {
      name: 'audit-mobile',
      testMatch: representative,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 390, height: 844 },
      },
    },
    {
      name: 'audit-dark-desktop',
      testMatch: representative,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1440, height: 1000 },
        colorScheme: 'dark',
      },
    },
    {
      name: 'audit-dark-mobile',
      testMatch: representative,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 390, height: 844 },
        colorScheme: 'dark',
      },
    },
  ],
});
