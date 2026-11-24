import base from './playwright.glass.config';
import { defineConfig } from '@playwright/test';
export default defineConfig({
  ...base,
  testMatch: [
    'campus-harmonization.spec.ts',
    'campus-phase36.spec.ts',
    'campus-phase4.spec.ts',
    'campus-phase4-cold.spec.ts',
    'campus-phase41.spec.ts',
  ],
  outputDir: '../.tools/phase35/browser-results',
});
