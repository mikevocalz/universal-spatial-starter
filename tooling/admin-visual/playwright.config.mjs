import { defineConfig } from 'playwright/test';
import { readDatabaseUrl } from '../../packages/payload/src/env.ts';

const database = new URL(readDatabaseUrl(process.env) ?? 'postgresql://invalid/invalid');
if (!['localhost', '127.0.0.1', '[::1]'].includes(database.hostname) || !database.pathname.endsWith('_test')) {
  throw new Error('Admin visual tests require a disposable loopback DATABASE_URL ending in _test.');
}

// Run only against the disposable, migrated CMS described in docs/ADMIN-VISUAL.md.
export default defineConfig({
  testDir: '.',
  testMatch: '*.spec.mjs',
  workers: 1,
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  updateSnapshots: 'none',
  timeout: 60_000,
  outputDir: '../../test-results/admin-visual',
  reporter: [['list'], ['html', { outputFolder: '../../playwright-report/admin-visual', open: 'never' }]],
  snapshotPathTemplate: '{testDir}/snapshots/{projectName}/{arg}{ext}',
  expect: { toHaveScreenshot: { animations: 'disabled', caret: 'hide', maxDiffPixelRatio: 0.001 } },
  use: {
    baseURL: 'http://localhost:5174',
    browserName: 'chromium',
    locale: 'en-US',
    timezoneId: 'UTC',
    colorScheme: 'light',
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'phone', use: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 } },
    { name: 'desktop', use: { viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 } },
  ],
});
