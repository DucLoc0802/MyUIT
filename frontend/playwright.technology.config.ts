import { defineConfig } from '@playwright/test';
import catalog from './playwright.catalog.config';

export default defineConfig({
  ...catalog,
  testDir: './e2e-technology',
  outputDir: '../.tools/technology-browser-results',
});
