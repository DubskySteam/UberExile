// Site and README screenshots from the browser preview's `showcase` scenario (`pnpm shots`).
// Not part of `pnpm test:pages`: run it by hand after a visible change and commit the WebP files.
import { defineConfig, devices } from '@playwright/test';

const PORT = 1430;

export default defineConfig({
  testDir: 'shots',
  outputDir: 'test-results/shots',
  reporter: 'list',
  use: { baseURL: `http://localhost:${PORT}` },
  projects: [
    {
      name: 'chromium',
      // The window size the layouts are written for, in the site's 16:10; saved at 1200×750.
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
  ],
  webServer: {
    command: 'pnpm preview',
    url: `http://localhost:${PORT}`,
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
