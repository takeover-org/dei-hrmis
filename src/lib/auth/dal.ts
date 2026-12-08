import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { readSession } from "./session";
import { needsTwoStep } from "./twostep";
import type { Role } from "@/generated/prisma/enums";

export type CurrentUser = {
  userId: string;
  staffId: string;
  roles: Role[];
  firstName: string;
  lastName: string;
  jobTitle: string;
  gender: "FEMALE" | "MALE";
  departmentId: string;
  departmentName: string;
  mustChangePassword: boolean;
};

/**
 * The session and account for this request (cached per request). `waitingForCode` is true while a person
 * whose role needs two-step sign-in has given their password but not yet the code from their phone.
 */
const loadSession = cache(async () => {
  const s = await readSession();
  if (!s) return null;
  const u = await db.user.findUnique({
    where: { id: s.userId },
    include: { staff: { include: { department: true } } },
  });
  if (!u || !u.active || u.staff.status !== "SERVING") return null;
  return { session: s, user: u, waitingForCode: needsTwoStep(u.roles) && !s.secondStepAt };
});

/** For the code page only: the half-signed-in person who still owes a code. */
export async function getWaitingForCode() {
  const l = await loadSession();
  return l?.waitingForCode ? l : null;
}

/** The fully signed-in person for this request, or null. A session still waiting for its code counts as signed out. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const l = await loadSession();
  if (!l || l.waitingForCode) return null;
  const u = l.user;
  return {
    userId: u.id,
    staffId: u.staffId,
    roles: u.roles,
    firstName: u.staff.firstName,
    lastName: u.staff.lastName,
    jobTitle: u.staff.jobTitle,
    gender: u.staff.gender,
    departmentId: u.staff.departmentId,
    departmentName: u.staff.department.name,
    mustChangePassword: u.mustChangePassword,
  };
});

/** Every page and action calls this: no session, no access. */
export async function requireUser(): Promise<CurrentUser> {
  const u = await getCurrentUser();
  if (!u) redirect((await getWaitingForCode()) ? "/two-step" : "/sign-in");
  return u;
}

export const hasRole = (u: CurrentUser, ...roles: Role[]) => roles.some((r) => u.roles.includes(r));

/** For pages: a person without the role gets the "not allowed" page, never the data. */
export async function requireRole(...roles: Role[]): Promise<CurrentUser> {
  const u = await requireUser();
  if (!hasRole(u, ...roles)) redirect("/not-allowed");
  return u;
}
