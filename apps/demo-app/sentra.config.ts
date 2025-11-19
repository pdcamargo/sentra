import { defineConfig } from "sentra";

export default defineConfig({
  baseURL: "http://localhost:3000",
  testDir: "./tests",
  testMatch: "**/*.test.ts",
  timeout: 30000,
  retries: 0,
  workers: 3, // Run tests in parallel with 3 workers
  browser: {
    type: "chromium",
    headless: true, // Run browser in headless mode - UI inspector still shows everything
    viewport: {
      width: 1280,
      height: 720,
    },
    launchOptions: {
      // devtools: true, // Not needed in headless mode
    },
  },
  reporters: ["console"],
  webServer: {
    command: "pnpm dev",
    port: 3000,
    timeout: 60000,
    reuseExistingServer: true, // Don't error if server is already running
  },
  ui: {
    enabled: true,
    port: 9223,
    open: true,
  },
});
