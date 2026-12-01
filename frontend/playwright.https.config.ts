import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './e2e-https',
  outputDir: './test-results/https',
  workers: 1,
  timeout: 120_000,
  use: {
    ignoreHTTPSErrors: true,
    serviceWorkers: 'block',
    launchOptions: process.env.ZIP_PLAYWRIGHT_CHROMIUM ? { executablePath: process.env.ZIP_PLAYWRIGHT_CHROMIUM } : undefined,
  },
  webServer: {
    command: 'npm run build && npm run preview -- --host 127.0.0.1 --port 4318 --strictPort',
    url: 'http://127.0.0.1:4318',
    timeout: 120_000,
    env: { VITE_USE_MOCK: 'false', VITE_API_BASE_URL: '/api' },
  },
})
