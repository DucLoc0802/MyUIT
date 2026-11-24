import base from './playwright.glass.config';
import { defineConfig } from '@playwright/test';
export default defineConfig({
  ...base,
  testMatch: ['campus-smart.spec.ts'],
  outputDir: '../.tools/campus-phase3/browser-results',
});
