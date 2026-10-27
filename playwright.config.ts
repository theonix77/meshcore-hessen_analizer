import { defineConfig } from "@playwright/test";
const nodeExecutable = JSON.stringify(process.execPath);
const webCommand = process.env.PLAYWRIGHT_WEB_COMMAND
  ?? `${nodeExecutable} node_modules/vite/bin/vite.js --host 127.0.0.1`;
export default defineConfig({
  testDir: "./tests",
  use: { baseURL: "http://127.0.0.1:5173", headless: true },
  webServer: {
    command: webCommand,
    url: "http://127.0.0.1:5173",
    reuseExistingServer: true,
  },
  projects: [
    { name: "desktop", use: { viewport: { width: 1440, height: 1000 } } },
    { name: "mobile", use: { viewport: { width: 390, height: 844 } } },
  ],
});
