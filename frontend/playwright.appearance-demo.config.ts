import { defineConfig, devices } from '@playwright/test';
import demo from './playwright.config';

// Run the existing functional regressions unchanged under both appearances.
const darkStorage = {
  cookies: [],
  origins: [
    {
      origin: 'http://127.0.0.1:3100',
      localStorage: [{ name: 'myuit:appearance', value: 'dark' }],
    },
  ],
};
export default defineConfig({
  ...demo,
  testMatch: 'demo.spec.ts',
  outputDir: '../.tools/appearance-demo-results',
  projects: [
    {
      name: 'light-desktop',
      use: { ...devices['Desktop Chrome'], colorScheme: 'light' },
    },
    {
      name: 'dark-desktop',
      use: {
        ...devices['Desktop Chrome'],
        colorScheme: 'light',
        storageState: darkStorage,
      },
    },
    {
      name: 'light-mobile',
      use: {
        ...devices['iPhone 13'],
        defaultBrowserType: 'chromium',
        colorScheme: 'light',
      },
    },
    {
      name: 'dark-mobile',
      use: {
        ...devices['iPhone 13'],
        defaultBrowserType: 'chromium',
        colorScheme: 'light',
        storageState: darkStorage,
      },
    },
  ],
});
