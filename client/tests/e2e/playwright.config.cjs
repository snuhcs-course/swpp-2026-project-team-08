// AI-generated with GPT-6.2-Sol, 2026-12-03, reviewed by Jaemin Kim
// Changed: Start isolated API and Expo servers for browser E2E

const path = require('node:path');
const { defineConfig } = require('@playwright/test');
const { apiOrigin, webOrigin } = require('./origins.cjs');

const clientDir = path.resolve(__dirname, '../..');

module.exports = defineConfig({
  testDir: '.',
  forbidOnly: true,
  workers: 1,
  timeout: 60_000,
  outputDir: path.join(clientDir, 'node_modules/.cache/playwright/results'),
  use: {
    baseURL: webOrigin,
    browserName: 'chromium',
  },
  webServer: [
    {
      command: 'uv run --frozen python -m tests.e2e.browser_server',
      cwd: path.resolve(clientDir, '../server'),
      url: `${apiOrigin}/health`,
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: `node node_modules/expo/bin/cli start --web --localhost --port ${new URL(webOrigin).port}`,
      cwd: clientDir,
      url: webOrigin,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        CI: '1',
        EXPO_OFFLINE: '1',
        EXPO_NO_DOTENV: '1',
        EXPO_PUBLIC_API_URL: apiOrigin,
      },
    },
  ],
});
