import { defineConfig } from '@playwright/test';

// Threshold stays 0: any changed pixel fails. Baselines of the current style live in baseline/semesta.
export default defineConfig({
  testDir: '.',
  testMatch: '*.spec.mjs',
  workers: 1,
  fullyParallel: false,
  timeout: 90000,
  retries: 0,
  reporter: [['list']],
  outputDir: 'test-results',
  snapshotPathTemplate: '{testDir}/baseline/semesta/{arg}{ext}',
  expect: { toHaveScreenshot: { threshold: 0, maxDiffPixels: 0, animations: 'disabled', caret: 'hide' } },
});
