import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.ts',
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL || 'http://127.0.0.1:4618',
    viewport: { width: 1366, height: 860 },
    actionTimeout: 3500,
  },
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : {
        command: 'npm run preview -- --port 4618 --strictPort --host 127.0.0.1',
        url: 'http://127.0.0.1:4618',
        reuseExistingServer: false,
      },
})
