// A database connection for the server scripts below (they run outside Next.js, so they cannot use src/lib/db.ts).
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

try {
  process.loadEnvFile();
} catch {
  // no .env file: the environment (Docker) provides DATABASE_URL
}

export function connect() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL is not set.");
    process.exit(1);
  }
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: url }), transactionOptions: { maxWait: 30_000, timeout: 60_000 } });
}
