import { defineConfig } from "@playwright/test";

// This is intentionally separate from the mocked unit/browser suite.
// Only the isolated GitHub Compose job starts the real TLS-backed API.
export default defineConfig({
  testDir: "./tests",
  testMatch: "**/live-backend.spec.ts",
  workers: 1,
  timeout: 25_000,
  use: {
    baseURL: "http://127.0.0.1:5173",
    headless: true,
  },
  webServer: {
    command: "node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5173 --strictPort",
    url: "http://127.0.0.1:5173",
    reuseExistingServer: false,
    timeout: 30_000,
  },
  projects: [
    { name: "desktop-live", use: { viewport: { width: 1440, height: 1000 } } },
    { name: "mobile-live", use: { viewport: { width: 390, height: 844 } } },
  ],
});
