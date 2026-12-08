import { defineConfig } from '@playwright/test';

const origin = new URL(process.env.HOPER_ORIGIN ?? 'http://127.0.0.1:3000');
const allowed = ['localhost', '127.0.0.1', '[::1]'];
if (origin.protocol !== 'http:' || !allowed.includes(origin.hostname) || origin.username || origin.password || origin.href !== origin.origin + '/') {
  throw new Error('Use a bare loopback HOPER_ORIGIN for UI fixtures.');
}

export default defineConfig({
  testDir: './tests/ui',
  outputDir: '.local/playwright/results',
  reporter: 'list',
  workers: 1,
  timeout: 90_000,
  use: {
    baseURL: origin.origin,
    browserName: 'chromium',
    channel: process.env.HOPER_UI_BROWSER_CHANNEL ?? 'msedge',
    actionTimeout: 10_000,
    viewport: { width: 1440, height: 900 },
  },
});
