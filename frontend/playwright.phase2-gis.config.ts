import base from './playwright.campus.config';
import { defineConfig } from '@playwright/test';
const origin = 'http://127.0.0.1:3411';
export default defineConfig({
  ...base,
  outputDir: '../.tools/campus-phase2/phase1-results',
  use: {
    ...base.use,
    baseURL: origin,
    storageState: {
      cookies: [],
      origins: [
        {
          origin,
          localStorage: [
            ...(typeof base.use?.storageState === 'object'
              ? base.use.storageState.origins[0]!.localStorage
              : []),
            { name: 'myuit.glass-workspace.v1', value: 'off' },
          ],
        },
      ],
    },
  },
  webServer: undefined,
});
