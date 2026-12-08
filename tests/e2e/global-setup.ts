import { execSync } from "node:child_process";

// Fresh test data for every run: apply any new migrations (never a reset), then the seed
// clears and reloads the sample staff. playwright.config.ts has already refused any non-local, non-_test database.
export default function globalSetup() {
  const env = { ...process.env, DATABASE_URL: process.env.TEST_DATABASE_URL };
  execSync("pnpm exec prisma migrate deploy", { env, stdio: "pipe" });
  execSync("pnpm exec tsx prisma/seed.ts", { env, stdio: "pipe" });
}
