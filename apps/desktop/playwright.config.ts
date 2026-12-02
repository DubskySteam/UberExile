// Page checks against the browser preview (`pnpm preview`): page fit at 1280×720 plus a
// screenshot of every page. Run with `pnpm test:pages`; screenshots land in test-results/pages/.
import { defineConfig, devices } from '@playwright/test';

const PORT = 1430;
const ci = !!process.env.CI;

export default defineConfig({
  testDir: 'e2e',
  outputDir: 'test-results',
  fullyParallel: true,
  forbidOnly: ci,
  reporter: ci ? [['github'], ['list']] : 'list',
  use: { baseURL: `http://localhost:${PORT}` },
  projects: [
    {
      name: 'chromium',
      // The size the page-fit rule is written for.
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 720 } },
    },
  ],
  webServer: {
    command: 'pnpm preview',
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !ci,
    timeout: 120_000,
  },
});
