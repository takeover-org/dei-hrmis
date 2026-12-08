import "server-only";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { hasRole, type CurrentUser } from "@/lib/auth/dal";
import { dateOf, todayYmd, type Ymd } from "@/lib/dates";

export class OutError extends Error {}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export type OutInput = {
  kind: "PERMISSION" | "FIELD_DUTY"; day: Ymd; lastDay: Ymd; leaveAt: string; backAt: string; place: string; purpose: string; idempotencyKey: string;
};

async function approverUserIds(staffId: string): Promise<string[]> {
  const s = await db.staff.findUniqueOrThrow({ where: { id: staffId }, include: { supervisor: { include: { user: true } } } });
  if (s.supervisor?.user?.active) return [s.supervisor.user.id];
  const hr = await db.user.findMany({ where: { active: true, roles: { has: "HR" }, NOT: { staffId } }, select: { id: true } });
  return hr.map((h) => h.id);
}

export async function applyOut(user: CurrentUser, i: OutInput) {
  const existing = await db.outOfOfficeRequest.findUnique({ where: { idempotencyKey: i.idempotencyKey } });
  if (existing) return existing;
  if (i.day < todayYmd()) throw new OutError("The date cannot be in the past.");
  const last = i.kind === "PERMISSION" ? i.day : i.lastDay || i.day;
  if (last < i.day) throw new OutError("The last day must be on or after the first day.");
  if (!TIME.test(i.leaveAt) || !TIME.test(i.backAt)) throw new OutError("Give the times as hours and minutes.");
  if (i.kind === "PERMISSION" && i.backAt <= i.leaveAt) throw new OutError("The time you are back must be after the time you leave.");
  if (!i.place.trim()) throw new OutError("Say where you are going.");
  if (!i.purpose.trim()) throw new OutError("Say why you are going.");

  const to = await approverUserIds(user.staffId);
  return db.$transaction(async (tx) => {
    const r = await tx.outOfOfficeRequest.create({
      data: {
        staffId: user.staffId, kind: i.kind, day: dateOf(i.day), lastDay: dateOf(last), leaveAt: i.leaveAt, backAt: i.backAt,
        place: i.place.trim(), purpose: i.purpose.trim(), status: "SUBMITTED", idempotencyKey: i.idempotencyKey,
      },
    });
    const what = i.kind === "PERMISSION" ? "permission to leave the office" : "field duty";
    if (to.length) await tx.notification.createMany({ data: to.map((userId) => ({ userId, title: `${user.firstName} ${user.lastName} asked for ${what}`, body: i.place.trim(), link: `/out/${r.id}` })) });
    await audit(tx, { actorUserId: user.userId, action: "out.apply", entity: "OutOfOfficeRequest", entityId: r.id, detail: { kind: i.kind } });
    return r;
  });
}

export async function outForViewer(user: CurrentUser, id: string) {
  const r = await db.outOfOfficeRequest.findUnique({ where: { id }, include: { staff: { include: { department: true, supervisor: true } } } });
  if (!r) return null;
  const isApplicant = r.staffId === user.staffId;
  const isHead = r.staff.supervisorId === user.staffId;
  const isHr = hasRole(user, "HR");
  if (!isApplicant && !isHead && !isHr && !hasRole(user, "EXECUTIVE")) return null;
  // the Head of Unit decides; HR decides only for people with no Head of Unit
  const canDecide = !isApplicant && r.status === "SUBMITTED" && (isHead || (isHr && !r.staff.supervisorId));
  const canCancel = isApplicant && (r.status === "SUBMITTED" || (r.status === "APPROVED" && r.day >= dateOf(todayYmd())));
  return { r, isApplicant, canDecide, canCancel };
}

export async function decideOut(user: CurrentUser, id: string, decision: "approve" | "return" | "cancel", note?: string) {
  const v = await outForViewer(user, id);
  if (!v) throw new OutError("You cannot act on this request.");
  if ((decision === "approve" || decision === "return") && !v.canDecide) throw new OutError("This request is not waiting for you.");
  if (decision === "cancel" && !v.canCancel) throw new OutError("This request can no longer be withdrawn.");
  if (decision === "return" && !note?.trim()) throw new OutError("Say why you are sending it back.");
  const now = new Date();
  const data =
    decision === "approve" ? { status: "APPROVED" as const, decidedById: user.userId, decidedAt: now }
    : decision === "return" ? { status: "RETURNED" as const, decidedById: user.userId, decidedAt: now, returnNote: note!.trim() }
    : { status: "CANCELLED" as const, cancelReason: note?.trim() || "Withdrawn by the applicant" };
  const applicant = await db.user.findUnique({ where: { staffId: v.r.staffId } });
  await db.$transaction(async (tx) => {
    const res = await tx.outOfOfficeRequest.updateMany({ where: { id, status: v.r.status }, data });
    if (res.count !== 1) throw new OutError("Someone else has just acted on this request. Refresh to see it.");
    if (decision !== "cancel" && applicant) {
      await tx.notification.create({ data: { userId: applicant.id, title: decision === "approve" ? "Your out-of-office request is approved" : "Your out-of-office request was sent back", body: decision === "approve" ? v.r.place : note!.trim(), link: `/out/${id}` } });
    }
    await audit(tx, { actorUserId: user.userId, action: `out.${decision}`, entity: "OutOfOfficeRequest", entityId: id, detail: { from: v.r.status, to: data.status } });
  });
}

/** Out-of-office requests waiting for this person. */
export async function outWaitingFor(user: CurrentUser) {
  const include = { staff: { include: { department: true } } } as const;
  const [team, noHead] = await Promise.all([
    db.outOfOfficeRequest.findMany({ where: { status: "SUBMITTED", staff: { supervisorId: user.staffId } }, include, orderBy: { day: "asc" } }),
    hasRole(user, "HR")
      ? db.outOfOfficeRequest.findMany({ where: { status: "SUBMITTED", staff: { supervisorId: null }, NOT: { staffId: user.staffId } }, include, orderBy: { day: "asc" } })
      : Promise.resolve([]),
  ]);
  return [...team, ...noHead];
}

export const OUT_WORDS = { PERMISSION: "Permission", FIELD_DUTY: "Field duty" } as const;
