import base from './playwright.glass.config';
import { defineConfig } from '@playwright/test';
export default defineConfig({
  ...base,
  testMatch: ['campus-harmonization.spec.ts'],
  outputDir: '../.tools/phase35/browser-results',
});
