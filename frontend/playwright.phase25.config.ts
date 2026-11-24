import base from './playwright.phase2-gis.config';
import { defineConfig } from '@playwright/test';
export default defineConfig({
  ...base,
  testMatch: ['campus-panorama.spec.ts'],
  outputDir: '../.tools/campus-phase25/panorama-results',
});
