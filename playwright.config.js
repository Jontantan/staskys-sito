const { defineConfig } = require('@playwright/test');
module.exports = defineConfig({
  testDir: 'tests',
  workers: 4,
  retries: 1,
  use: { baseURL: 'http://localhost:5057', locale: 'it-IT' },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
  webServer: { command: 'npx serve -l 5057 .', port: 5057, reuseExistingServer: true },
});
