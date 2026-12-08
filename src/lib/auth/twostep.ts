import "server-only";
import { createHash, randomInt } from "node:crypto";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import type { Role } from "@/generated/prisma/enums";
import { checkCode, newSecret } from "./totp";
import { open, seal } from "./secretbox";

/** These roles can see every staff record and file, so they also need a code from their phone to sign in. */
export const TWO_STEP_ROLES: Role[] = ["HR", "EXECUTIVE", "ADMIN"];
export const needsTwoStep = (roles: Role[]) => roles.some((r) => TWO_STEP_ROLES.includes(r));

export const MAX_CODE_FAILS = 5;
const RECOVERY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const hashCode = (c: string) => createHash("sha256").update(c.toUpperCase().replace(/[\s-]/g, "")).digest("hex");

/** The key being set up (made on first visit and kept until set-up finishes), in plain text for the QR code. */
export async function pendingSecret(userId: string): Promise<string> {
  const u = await db.user.findUniqueOrThrow({ where: { id: userId } });
  if (u.totpEnabledAt) throw new Error("already set up");
  if (u.totpSecret) return open(u.totpSecret);
  const secret = newSecret();
  // only set it if nobody else (another tab) set one first, so the QR code and the saved key always match
  await db.user.updateMany({ where: { id: userId, totpSecret: null }, data: { totpSecret: seal(secret) } });
  return open((await db.user.findUniqueOrThrow({ where: { id: userId } })).totpSecret!);
}

function newRecoveryCodes(): string[] {
  const pick = () => Array.from({ length: 4 }, () => RECOVERY_ALPHABET[randomInt(RECOVERY_ALPHABET.length)]).join("");
  return Array.from({ length: 8 }, () => `${pick()}-${pick()}`);
}

export type CodeResult = { ok: true; recoveryCodes?: string[]; usedRecovery?: boolean; left?: number } | { ok: false; error: string; signedOut?: boolean };

/**
 * Checks the code for this session. On the first success it switches two-step sign-in on and returns
 * eight recovery codes to show once. Five wrong codes end the session.
 */
export async function giveCode(sessionId: string, userId: string, input: string): Promise<CodeResult> {
  const u = await db.user.findUniqueOrThrow({ where: { id: userId } });
  if (!u.totpSecret) return { ok: false, error: "Start again: open this page once more to get your QR code." };
  const now = Date.now();
  const cleaned = input.trim();
  const settingUp = !u.totpEnabledAt;

  let step: number | null = null;
  let recoveryId: string | null = null;
  if (/^\d[\d\s]*$/.test(cleaned)) {
    step = checkCode(open(u.totpSecret), cleaned, now, u.totpLastStep);
  } else if (!settingUp && cleaned.length >= 8) {
    const hit = await db.recoveryCode.findFirst({ where: { userId, usedAt: null, codeHash: hashCode(cleaned) } });
    recoveryId = hit?.id ?? null;
  }

  if (step === null && recoveryId === null) {
    const s = await db.session.update({ where: { id: sessionId }, data: { secondStepFails: { increment: 1 } } });
    await audit(db, { actorUserId: userId, action: "auth.code-fail", entity: "User", entityId: userId });
    if (s.secondStepFails >= MAX_CODE_FAILS) {
      await db.session.update({ where: { id: sessionId }, data: { revokedAt: new Date() } });
      await audit(db, { actorUserId: userId, action: "auth.code-locked", entity: "User", entityId: userId });
      return { ok: false, signedOut: true, error: "Too many wrong codes. Sign in again." };
    }
    return { ok: false, error: settingUp ? "That code is not right. Check the six numbers in the app and try again." : "That code is not right, or it was already used. Wait for the next code in the app and try again." };
  }

  let codes: string[] | undefined;
  const left = await db.$transaction(async (tx) => {
    if (recoveryId) {
      const used = await tx.recoveryCode.updateMany({ where: { id: recoveryId, usedAt: null }, data: { usedAt: new Date(now) } });
      if (used.count !== 1) throw new Error("recovery code race");
    } else {
      // optimistic guard: a parallel request with the same code loses
      const res = await tx.user.updateMany({
        where: { id: userId, OR: [{ totpLastStep: null }, { totpLastStep: { lt: step! } }] },
        data: { totpLastStep: step!, ...(settingUp ? { totpEnabledAt: new Date(now) } : {}) },
      });
      if (res.count !== 1) throw new Error("code race");
    }
    if (settingUp) {
      codes = newRecoveryCodes();
      await tx.recoveryCode.updateMany({ where: { userId, usedAt: null }, data: { usedAt: new Date(now) } });
      await tx.recoveryCode.createMany({ data: codes.map((c) => ({ userId, codeHash: hashCode(c) })) });
    }
    await tx.session.update({ where: { id: sessionId }, data: { secondStepAt: new Date(now), secondStepFails: 0 } });
    await audit(tx, { actorUserId: userId, action: settingUp ? "auth.two-step-on" : recoveryId ? "auth.recovery-code" : "auth.code-ok", entity: "User", entityId: userId });
    return recoveryId ? tx.recoveryCode.count({ where: { userId, usedAt: null } }) : undefined;
  }).catch((e: Error) => {
    if (e.message.endsWith("race")) return "race" as const;
    throw e;
  });
  if (left === "race") return { ok: false, error: "That code was just used. Wait for the next code in the app." };
  return { ok: true, recoveryCodes: codes, usedRecovery: !!recoveryId, left: left ?? undefined };
}

/** HR or an administrator switches someone's two-step sign-in off (lost phone). They set it up again at next sign-in. */
export async function resetTwoStep(actorUserId: string, userId: string) {
  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { totpSecret: null, totpEnabledAt: null, totpLastStep: null } });
    await tx.recoveryCode.updateMany({ where: { userId, usedAt: null }, data: { usedAt: new Date() } });
    await tx.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
    await audit(tx, { actorUserId, action: "auth.two-step-reset", entity: "User", entityId: userId });
  });
}
