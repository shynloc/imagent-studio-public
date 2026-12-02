import { defineConfig, devices } from "@playwright/test";

// A release check can run its own loopback server without accidentally
// exercising a different checkout that is already listening on port 3000.
const port = Number(process.env.E2E_PORT ?? 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid E2E_PORT");
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  workers: 4,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  // Explicit opt-in for an already running loopback Docker release candidate.
  webServer: process.env.E2E_USE_RUNNING_SERVER === "1" && process.env.E2E_PORT ? undefined : {
    command: `npm run dev -- --hostname 127.0.0.1 --port ${port}`,
    env: { APP_URL: baseURL },
    url: baseURL,
    reuseExistingServer: !process.env.CI && !process.env.E2E_PORT,
    timeout: 120_000,
  },
});
