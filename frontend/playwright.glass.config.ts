import base from './playwright.campus.config';
import { defineConfig } from '@playwright/test';
const origin = 'http://127.0.0.1:3411';
export default defineConfig({
  ...base,
  testMatch: ['campus-glass.spec.ts'],
  outputDir: '../.tools/campus-phase2/browser-results',
  use: {
    ...base.use,
    actionTimeout: 12000,
    baseURL: origin,
    storageState: {
      cookies: [],
      origins: [
        {
          origin,
          localStorage:
            typeof base.use?.storageState === 'object'
              ? base.use.storageState.origins[0]!.localStorage.filter(
                  (item) => item.name !== 'myuit.glass-workspace.v1',
                )
              : [],
        },
      ],
    },
  },
  webServer: undefined,
});
