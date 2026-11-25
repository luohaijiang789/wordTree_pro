import { defineConfig } from "@playwright/test";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
const cached = path.join(
  homedir(),
  ".cache/ms-playwright/chromium-1255/chrome-linux64/chrome",
);
export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: "list",
  use: {
    baseURL: process.env.E2E_BASE_URL || "http://127.0.0.1",
    viewport: { width: 1440, height: 1000 },
    headless: true,
    launchOptions: {
      args: ["--renderer-process-limit=1", "--disable-gpu"],
      executablePath:
        process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ||
        (existsSync(cached) ? cached : undefined),
    },
    trace: "retain-on-failure",
  },
});
