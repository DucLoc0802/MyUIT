import base from './playwright.local.config';
import { defineConfig } from '@playwright/test';
const origin = 'http://127.0.0.1:3411';
export default defineConfig({
  ...base,
  outputDir: '../.tools/campus-phase2/regression-results',
  use: {
    ...base.use,
    baseURL: origin,
    launchOptions: { args: ['--enable-unsafe-swiftshader'] },
    storageState: {
      cookies: [],
      origins: [
        {
          origin,
          localStorage:
            typeof base.use?.storageState === 'object'
              ? base.use.storageState.origins[0]!.localStorage
              : [],
        },
      ],
    },
  },
  webServer: undefined,
});
