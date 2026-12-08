import "server-only";
import { headers } from "next/headers";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";

type Tx = Prisma.TransactionClient;

/** Append-only record of who did what. Call inside the same transaction as the change. */
export async function audit(
  tx: Tx | typeof db,
  e: { actorUserId: string | null; action: string; entity: string; entityId?: string; detail?: Prisma.InputJsonValue },
) {
  let ip: string | null = null;
  try {
    ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
  } catch {
    // outside a request (seed, scripts)
  }
  await tx.auditLog.create({ data: { ...e, ip } });
}
