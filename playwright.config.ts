import { defineConfig, devices } from '@playwright/test';

// CHROMIUM_PATH lets the suite run against a supplied Chromium binary (for sandboxes where
// Playwright's own browser download is blocked). Unset in CI, where `playwright install` is used.
const chromiumPath = process.env.CHROMIUM_PATH;

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30_000,
  use: {
    baseURL: process.env.E2E_BASE_URL || 'http://localhost:4173',
    locale: 'ta-IN',
    trace: 'on-first-retry',
    launchOptions: chromiumPath
      ? { executablePath: chromiumPath, args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'] }
      : {},
  },
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: 'npm run preview -- --port 4173 --strictPort',
        url: 'http://localhost:4173',
        reuseExistingServer: !process.env.CI,
        timeout: 60_000,
      },
  projects: [
    {
      name: 'android-low-end',
      use: { ...devices['Pixel 5'], viewport: { width: 360, height: 740 } },
    },
  ],
});
