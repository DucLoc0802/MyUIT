import { defineConfig, devices } from '@playwright/test';
import api from './playwright.api.config';

// Real API/PostgreSQL checks. The API must trust the exact browser origin.
const baseURL = process.env.THEME_API_BASE_URL ?? 'http://127.0.0.1:3200';
const storageState = {
  cookies: [],
  origins: [
    {
      origin: new URL(baseURL).origin,
      localStorage: [{ name: 'myuit:appearance', value: 'dark' }],
    },
  ],
};
export default defineConfig({
  ...api,
  webServer: process.env.THEME_API_BASE_URL ? undefined : api.webServer,
  testMatch: ['auth-settings.spec.ts', 'goal-completion.spec.ts'],
  outputDir: '../.tools/dark-theme-api-results',
  use: { ...api.use, baseURL },
  projects: [
    {
      name: 'dark-desktop-api',
      use: { ...devices['Desktop Chrome'], colorScheme: 'light', storageState },
    },
    {
      name: 'dark-mobile-api',
      use: {
        ...devices['iPhone 13'],
        defaultBrowserType: 'chromium',
        colorScheme: 'light',
        storageState,
      },
    },
  ],
});
