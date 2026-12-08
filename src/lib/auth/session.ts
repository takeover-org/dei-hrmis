import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { db } from "@/lib/db";

export const SESSION_COOKIE = "dei_session";
const IDLE_MINUTES = 30; // sign out after 30 minutes without activity
const MAX_HOURS = 12; // and always after 12 hours

const hash = (token: string) => createHash("sha256").update(token).digest("hex");

/** `secondStepDone` is false for roles that must still give a code from their phone (see twostep.ts). */
export async function createSession(userId: string, secondStepDone: boolean) {
  const token = randomBytes(32).toString("base64url");
  const h = await headers();
  const now = Date.now();
  await db.session.create({
    data: {
      tokenHash: hash(token),
      userId,
      expiresAt: new Date(now + MAX_HOURS * 3600_000),
      ip: h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
      userAgent: h.get("user-agent")?.slice(0, 300) ?? null,
      secondStepAt: secondStepDone ? new Date(now) : null,
    },
  });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_HOURS * 3600,
  });
}

/** The live session for this request, or null. Expired, idle or revoked sessions count as signed out. */
export async function readSession() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const s = await db.session.findUnique({ where: { tokenHash: hash(token) } });
  if (!s || s.revokedAt) return null;
  const now = Date.now();
  if (s.expiresAt.getTime() < now || now - s.lastSeenAt.getTime() > IDLE_MINUTES * 60_000) return null;
  // refresh "last seen" at most once a minute
  if (now - s.lastSeenAt.getTime() > 60_000) {
    await db.session.update({ where: { id: s.id }, data: { lastSeenAt: new Date(now) } });
  }
  return s;
}

export async function endSession() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    await db.session.updateMany({ where: { tokenHash: hash(token), revokedAt: null }, data: { revokedAt: new Date() } });
  }
  store.delete(SESSION_COOKIE);
}
