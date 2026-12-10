import { defineConfig } from '@playwright/test';

// The smoke test needs the production build: the service worker only exists there.
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:4173/' },
  projects: [
    {
      name: 'phone-360',
      use: { browserName: 'chromium', viewport: { width: 360, height: 740 } },
    },
    {
      name: 'phone-430',
      use: { browserName: 'chromium', viewport: { width: 430, height: 900 } },
    },
  ],
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173/',
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
