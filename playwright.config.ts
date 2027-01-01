import { defineConfig, devices } from "@playwright/test";

const port = 3007;
const sqlSpecs = /[\\/]sql(ite)?_[^\\/]*\.spec\.ts$/;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  reporter: [["list"]],
  timeout: 120_000,
  use: {
    baseURL: `http://localhost:${port}`,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "Google Chrome",
      use: { ...devices["Desktop Chrome"], channel: "chrome" },
      testIgnore: sqlSpecs,
    },
    {
      // SQL specs each open the remote database over HTTP range requests, which is slow when
      // several run at once, so they run one at a time.
      name: "Google Chrome SQL",
      use: { ...devices["Desktop Chrome"], channel: "chrome" },
      testMatch: sqlSpecs,
      workers: 1,
    },
  ],
  webServer: {
    command: `npm run dev -- --port ${port}`,
    port,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
