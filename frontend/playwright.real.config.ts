import { defineConfig } from '@playwright/test'

const origin = 'http://127.0.0.1:4318'

export default defineConfig({
  testDir: './e2e-real',
  outputDir: './test-results/real',
  workers: 1,
  timeout: 120_000,
  use: {
    baseURL: origin,
    timezoneId: 'Asia/Seoul',
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
    launchOptions: process.env.ZIP_PLAYWRIGHT_CHROMIUM ? { executablePath: process.env.ZIP_PLAYWRIGHT_CHROMIUM } : undefined,
  },
  webServer: {
    command: 'npm run build && npm run preview -- --host 127.0.0.1 --port 4318 --strictPort',
    url: origin,
    timeout: 120_000,
    env: { VITE_USE_MOCK: 'false', VITE_API_BASE_URL: '/api', VITE_PROXY_TARGET: 'http://127.0.0.1:4818' },
  },
})
