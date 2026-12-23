import { defineConfig } from '@playwright/test';
import dotenv from 'dotenv';

dotenv.config();

export default defineConfig({
  testDir: './tests',
  fullyParallel: false, // keep serial while testing shared staging state
  retries: 1,
  use: {
    permissions: ['clipboard-read', 'clipboard-write'],
    baseURL: process.env.BASE_URL, // e.g. https://your-staging-url.up.railway.app
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
});