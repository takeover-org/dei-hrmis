import { defineConfig } from "prisma/config";

// Load .env when it exists (Node built-in; no dotenv package).
try {
  process.loadEnvFile();
} catch {
  // no .env file: the environment must already provide DATABASE_URL
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: process.env["DATABASE_URL"],
  },
});
