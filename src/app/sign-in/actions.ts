"use server";
import { redirect } from "next/navigation";
import { hash, verify } from "@node-rs/argon2";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { createSession, endSession } from "@/lib/auth/session";
import { getCurrentUser, getWaitingForCode } from "@/lib/auth/dal";
import { needsTwoStep } from "@/lib/auth/twostep";

export type FormState = { error?: string; fields?: Record<string, string> } | undefined;

const MAX_FAILS = 5;
const LOCK_MINUTES = 15;
const WRONG = "That staff number or password is not right. Check both and try again.";

// A real hash of a throwaway password, so an unknown staff number takes as long as a wrong password.
const DUMMY_HASH = hash("dummy-password-for-timing");

const SignIn = z.object({ login: z.string().trim().min(1, "Enter your staff number or email."), password: z.string().min(1, "Enter your password.") });

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const parsed = SignIn.safeParse({ login: form.get("login"), password: form.get("password") });
  const login = String(form.get("login") ?? "");
  if (!parsed.success) return { error: parsed.error.issues[0].message, fields: { login } };

  const key = parsed.data.login.toUpperCase();
  const staff = await db.staff.findFirst({
    where: { OR: [{ staffNo: key }, { email: parsed.data.login.toLowerCase() }] },
    include: { user: true },
  });
  const user = staff?.user;
  if (!user || !user.active || staff.status !== "SERVING") {
    await verify(await DUMMY_HASH, parsed.data.password).catch(() => false); // same time either way
    return { error: WRONG, fields: { login } };
  }
  if (user.lockedUntil && user.lockedUntil > new Date()) {
    return { error: `Too many wrong tries. Try again after ${LOCK_MINUTES} minutes, or ask the HR office.`, fields: { login } };
  }
  const ok = await verify(user.passwordHash, parsed.data.password).catch(() => false);
  if (!ok) {
    const fails = user.failedAttempts + 1;
    await db.user.update({
      where: { id: user.id },
      data: { failedAttempts: fails >= MAX_FAILS ? 0 : fails, lockedUntil: fails >= MAX_FAILS ? new Date(Date.now() + LOCK_MINUTES * 60_000) : null },
    });
    await audit(db, { actorUserId: user.id, action: fails >= MAX_FAILS ? "auth.locked" : "auth.fail", entity: "User", entityId: user.id });
    return { error: fails >= MAX_FAILS ? `Too many wrong tries. Try again after ${LOCK_MINUTES} minutes, or ask the HR office.` : WRONG, fields: { login } };
  }
  await db.user.update({ where: { id: user.id }, data: { failedAttempts: 0, lockedUntil: null, lastSignInAt: new Date() } });
  const twoStep = needsTwoStep(user.roles);
  await createSession(user.id, !twoStep);
  await audit(db, { actorUserId: user.id, action: twoStep ? "auth.password-ok" : "auth.signin", entity: "User", entityId: user.id });
  redirect(twoStep ? "/two-step" : user.mustChangePassword ? "/change-password" : "/");
}

export async function signOut() {
  const u = (await getCurrentUser()) ?? (await getWaitingForCode().then((w) => (w ? { userId: w.user.id } : null)));
  await endSession();
  if (u) await audit(db, { actorUserId: u.userId, action: "auth.signout", entity: "User", entityId: u.userId });
  redirect("/sign-in");
}

const NewPassword = z
  .object({ password: z.string().min(10, "Use at least 10 characters."), confirm: z.string() })
  .refine((v) => v.password === v.confirm, { message: "The two passwords are not the same.", path: ["confirm"] });

export async function changePassword(_: FormState, form: FormData): Promise<FormState> {
  const u = await getCurrentUser();
  if (!u) redirect("/sign-in");
  const parsed = NewPassword.safeParse({ password: form.get("password"), confirm: form.get("confirm") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const user = await db.user.findUniqueOrThrow({ where: { id: u.userId } });
  if (await verify(user.passwordHash, parsed.data.password).catch(() => false)) return { error: "Choose a new password, not the one you were given." };
  await db.user.update({ where: { id: u.userId }, data: { passwordHash: await hash(parsed.data.password), mustChangePassword: false } });
  await audit(db, { actorUserId: u.userId, action: "auth.password-changed", entity: "User", entityId: u.userId });
  redirect("/");
}
