import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const globalForDb = globalThis as unknown as { db?: PrismaClient };

function client(): PrismaClient {
  if (globalForDb.db) return globalForDb.db;
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set");
  // kept on globalThis: one connection pool per server process (and it survives hot reloads in development)
  return (globalForDb.db = new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
    // a hosted database that sleeps when idle (e.g. Neon's free plan) needs a few seconds to wake for the first visitor
    transactionOptions: { maxWait: 10_000, timeout: 15_000 },
  }));
}

// Connects on first use, not when the module loads, so the site can be built (e.g. on Vercel) before a database exists.
export const db = new Proxy({} as PrismaClient, {
  get(_, prop) {
    const c = client();
    const v = Reflect.get(c, prop, c);
    return typeof v === "function" ? v.bind(c) : v;
  },
});
