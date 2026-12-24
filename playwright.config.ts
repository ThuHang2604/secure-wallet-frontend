import { defineConfig } from '@playwright/test';

// The settings of the running stack, which is started from the backend repository
process.loadEnvFile(process.env.E2E_ENV_FILE ?? '../secure-wallet-backend/.env');

export default defineConfig({
  testDir: './e2e',
  // One browser at a time: the tests share one backend and its rate limits
  workers: 1,
  forbidOnly: true,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:3000',
    locale: 'vi-VN',
  },
});
