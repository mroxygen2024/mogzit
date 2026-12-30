import { defineConfig, devices } from '@playwright/test';

// Phone at the SRS minimum of 360px, tablet and desktop.
const viewport = (width: number, height: number) => ({ viewport: { width, height } });

export default defineConfig({
  testDir: 'tests/e2e',
  forbidOnly: !!process.env.CI,
  use: { baseURL: 'http://localhost:4173' },
  projects: [
    { name: 'mobile', use: { ...devices['Pixel 7'], ...viewport(360, 800) } },
    { name: 'tablet', use: { ...devices['Desktop Chrome'], ...viewport(768, 1024) } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'], ...viewport(1280, 800) } },
  ],
  webServer: [
    {
      command: 'pnpm --filter @mogzit/web build && pnpm --filter @mogzit/web preview --port 4173',
      url: 'http://localhost:4173',
      reuseExistingServer: !process.env.CI,
    },
    {
      // The component showcase is served only by the dev server.
      command: 'pnpm --filter @mogzit/web dev --port 5174 --strictPort',
      url: 'http://localhost:5174',
      reuseExistingServer: !process.env.CI,
    },
  ],
});
