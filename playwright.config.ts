import { defineConfig, devices } from "@playwright/test";

try { process.loadEnvFile(); } catch { /* CI provides the environment */ }

// Tests only ever touch a local database whose name ends in _test.
const testDb = process.env.TEST_DATABASE_URL ?? "";
if (!/@(localhost|127\.0\.0\.1)[:/].*_test$/.test(testDb)) {
  throw new Error("TEST_DATABASE_URL must be a local database ending in _test. Refusing to run.");
}
const PORT = 3311;
// A fixed key for the test server and the seed (test data only), so both seal and open the sample two-step keys alike.
process.env.APP_SECRET_KEY = Buffer.alloc(32, 7).toString("base64");

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  // HR sign-ins may wait up to 30 seconds for the next two-step code (each code works once)
  timeout: 120_000,
  reporter: [["list"]],
  globalSetup: "./tests/e2e/global-setup.ts",
  use: { baseURL: `http://localhost:${PORT}`, channel: "chrome", trace: "retain-on-failure" },
  projects: [
    { name: "laptop", use: { ...devices["Desktop Chrome"], channel: "chrome", viewport: { width: 1440, height: 900 } } },
    { name: "phone", use: { ...devices["Pixel 7"], channel: "chrome", viewport: { width: 390, height: 844 } } },
  ],
  webServer: {
    command: `pnpm exec next start --port ${PORT}`,
    url: `http://localhost:${PORT}/sign-in`,
    reuseExistingServer: false,
    env: { DATABASE_URL: testDb, NODE_ENV: "production", APP_SECRET_KEY: process.env.APP_SECRET_KEY },
    timeout: 60_000,
  },
});
