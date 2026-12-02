import { defineConfig, devices } from '@playwright/test';

/** Tests de bout en bout sur la version construite (npm run build), comme en ligne. */
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  fullyParallel: false,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:4174/', trace: 'off' },
  webServer: { command: 'npx vite preview --port 4174 --strictPort', url: 'http://localhost:4174/', reuseExistingServer: true },
  projects: [{ name: 'ordinateur', use: { ...devices['Desktop Chrome'] } }],
});
