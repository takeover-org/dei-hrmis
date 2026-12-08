import "server-only";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { hasRole, type CurrentUser } from "@/lib/auth/dal";
import { dateOf, todayYmd, yearOf, ymdOf, addDays, type Ymd } from "@/lib/dates";
import { annualEntitlementForYear, countWorkingDays, daysLeft, lastDayBefore, overlaps } from "./rules";

export class LeaveError extends Error {}

export async function holidaySet(): Promise<Set<Ymd>> {
  const rows = await db.publicHoliday.findMany({ select: { date: true } });
  return new Set(rows.map((r) => ymdOf(r.date)));
}

async function setting<T>(key: string, fallback: T): Promise<T> {
  const s = await db.setting.findUnique({ where: { key } });
  return (s?.value as T) ?? fallback;
}

export type Balance = { typeCode: string; name: string; entitlement: number | null; left: number | null; taken: number };

/** Leave balances for a year. Annual by salary scale (C-b), special 10 (C-f 4), sick shown as days taken. */
export async function balances(staffId: string, year = yearOf(todayYmd())): Promise<Balance[]> {
  const staff = await db.staff.findUniqueOrThrow({ where: { id: staffId } });
  const [types, ent, reqs, adjs] = await Promise.all([
    db.leaveType.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    db.annualEntitlement.findUnique({ where: { salaryScale: staff.salaryScale } }),
    db.leaveRequest.findMany({ where: { staffId, firstDay: { gte: dateOf(`${year}-01-01`), lte: dateOf(`${year}-12-31`) } } }),
    db.leaveAdjustment.findMany({ where: { staffId, year } }),
  ]);
  const uses = reqs.map((r) => ({ typeCode: r.typeCode, year, workingDays: r.workingDays, status: r.status }));
  return types
    .filter((t) => !t.gender || t.gender === staff.gender)
    .map((t) => {
      const entitlement =
        t.code === "ANNUAL" ? annualEntitlementForYear(ent?.days ?? 0, year, ymdOf(staff.dateJoined)) : t.daysPerYear ?? null;
      const taken = uses.filter((u) => u.typeCode === t.code && u.status === "APPROVED").reduce((s, u) => s + u.workingDays, 0);
      const left = entitlement === null ? null : daysLeft({ entitlement, typeCode: t.code, year, uses, adjustments: adjs });
      return { typeCode: t.code, name: t.name, entitlement, left, taken };
    });
}

const notify = (tx: Parameters<Parameters<typeof db.$transaction>[0]>[0], userIds: string[], title: string, body: string, link: string) =>
  userIds.length ? tx.notification.createMany({ data: userIds.map((userId) => ({ userId, title, body, link })) }) : Promise.resolve();

async function hrUserIds(exceptUserId?: string) {
  const rows = await db.user.findMany({ where: { active: true, roles: { has: "HR" } }, select: { id: true } });
  return rows.map((r) => r.id).filter((id) => id !== exceptUserId);
}

export type ApplyInput = { typeCode: string; firstDay: Ymd; returnDay: Ymd; coverStaffId?: string; note?: string; idempotencyKey: string };

export async function applyLeave(user: CurrentUser, input: ApplyInput) {
  const existing = await db.leaveRequest.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
  if (existing) return existing; // a second tap on "Send" does nothing new

  const today = todayYmd();
  const holidays = await holidaySet();
  const type = await db.leaveType.findUnique({ where: { code: input.typeCode } });
  if (!type || !type.active) throw new LeaveError("Choose a type of leave.");
  if (type.gender && type.gender !== user.gender) throw new LeaveError(`${type.name} leave is not available for your record. Ask the HR office.`);
  if (input.returnDay <= input.firstDay) throw new LeaveError("The day you are back must be after your first day off.");
  const earliest = type.code === "SICK" ? addDays(today, -30) : today; // sick leave may be recorded afterwards (C-e 4)
  if (input.firstDay < earliest) throw new LeaveError("Your first day off cannot be in the past.");
  const lastDay = lastDayBefore(input.returnDay, holidays);
  if (lastDay < input.firstDay) throw new LeaveError("Those dates have no working days in them.");
  const workingDays = countWorkingDays(input.firstDay, lastDay, holidays);
  if (workingDays < 1) throw new LeaveError("Those dates have no working days in them.");
  if (yearOf(input.firstDay) !== yearOf(lastDay)) throw new LeaveError("Leave cannot run across 31 December. Make one request for each year.");
  if (type.daysPerEvent && workingDays > type.daysPerEvent) {
    throw new LeaveError(`${type.name} leave is ${type.daysPerEvent} working days. Ask the HR office about extra days.`);
  }
  const bal = (await balances(user.staffId, yearOf(input.firstDay))).find((b) => b.typeCode === type.code);
  if (bal?.left !== null && bal?.left !== undefined && type.code !== "SICK" && workingDays > bal.left) {
    throw new LeaveError(`You have ${bal.left} ${type.name.toLowerCase()} days left. These dates need ${workingDays}.`);
  }
  const mine = await db.leaveRequest.findMany({
    where: { staffId: user.staffId, status: { in: ["SUBMITTED", "RECOMMENDED", "APPROVED"] } },
  });
  if (mine.some((r) => overlaps(input.firstDay, lastDay, ymdOf(r.firstDay), ymdOf(r.lastDay)))) {
    throw new LeaveError("You already have leave on some of these days.");
  }
  if (input.coverStaffId) {
    if (input.coverStaffId === user.staffId) throw new LeaveError("Choose someone else to cover your work.");
    const c = await db.staff.findUnique({ where: { id: input.coverStaffId } });
    if (!c || c.status !== "SERVING") throw new LeaveError("Choose a serving member of staff to cover your work.");
  }

  const me = await db.staff.findUniqueOrThrow({ where: { id: user.staffId }, include: { supervisor: { include: { user: true } } } });
  const viaHead = (await setting("leave.headOfUnitRecommends", true)) && me.supervisor?.user?.active;
  const status = viaHead ? "SUBMITTED" : "RECOMMENDED";

  return db.$transaction(async (tx) => {
    const r = await tx.leaveRequest.create({
      data: {
        staffId: user.staffId, typeCode: type.code, firstDay: dateOf(input.firstDay), lastDay: dateOf(lastDay),
        returnDay: dateOf(input.returnDay), workingDays, coverStaffId: input.coverStaffId || null,
        note: input.note?.trim() || null, status, idempotencyKey: input.idempotencyKey,
      },
    });
    const who = `${user.firstName} ${user.lastName}`;
    if (viaHead) await notify(tx, [me.supervisor!.user!.id], `${who} asked for ${type.name.toLowerCase()} leave`, `${workingDays} working days`, `/approvals?open=${r.id}`);
    else await notify(tx, await hrUserIds(user.userId), `${who} asked for ${type.name.toLowerCase()} leave`, `${workingDays} working days`, `/approvals?open=${r.id}`);
    await audit(tx, { actorUserId: user.userId, action: "leave.apply", entity: "LeaveRequest", entityId: r.id, detail: { typeCode: type.code, workingDays, status } });
    return r;
  });
}

/** Load a request only if this person may see it. */
export async function requestForViewer(user: CurrentUser, id: string) {
  const r = await db.leaveRequest.findUnique({
    where: { id },
    include: { type: true, cover: true, staff: { include: { department: true, supervisor: true } } },
  });
  if (!r) return null;
  const isApplicant = r.staffId === user.staffId;
  const isHead = r.staff.supervisorId === user.staffId;
  if (!isApplicant && !isHead && !hasRole(user, "HR", "EXECUTIVE")) return null;
  const canRecommend = isHead && !isApplicant && r.status === "SUBMITTED";
  const canApprove = hasRole(user, "HR") && !isApplicant && r.status === "RECOMMENDED";
  const canCancel = isApplicant && (r.status === "SUBMITTED" || r.status === "RECOMMENDED");
  return { r, isApplicant, canRecommend, canApprove, canCancel };
}

export type Decision = "recommend" | "approve" | "return" | "cancel";

export async function decide(user: CurrentUser, id: string, decision: Decision, note?: string) {
  const v = await requestForViewer(user, id);
  if (!v) throw new LeaveError("You cannot act on this request.");
  const { r } = v;
  const applicant = await db.user.findUnique({ where: { staffId: r.staffId } });
  const typeName = r.type.name.toLowerCase();
  const by = `${user.firstName} ${user.lastName}`;

  if (decision === "return" && !note?.trim()) throw new LeaveError("Say why you are sending it back.");
  if (decision === "cancel" && !v.canCancel) throw new LeaveError("This request can no longer be withdrawn.");
  if (decision === "recommend" && !v.canRecommend) throw new LeaveError("This request is not waiting for you.");
  if (decision === "approve" && !v.canApprove) throw new LeaveError("This request is not waiting for the HR office.");
  if (decision === "return" && !v.canRecommend && !v.canApprove) throw new LeaveError("This request is not waiting for you.");

  return db.$transaction(async (tx) => {
    // guard against two people acting at once: only change it if the status is still what we saw
    const now = new Date();
    const data =
      decision === "recommend" ? { status: "RECOMMENDED" as const, recommendedById: user.userId, recommendedAt: now }
      : decision === "approve" ? { status: "APPROVED" as const, decidedById: user.userId, decidedAt: now }
      : decision === "return" ? { status: "RETURNED" as const, decidedById: user.userId, decidedAt: now, returnNote: note!.trim() }
      : { status: "CANCELLED" as const, cancelReason: note?.trim() || "Withdrawn by the applicant" };
    const res = await tx.leaveRequest.updateMany({ where: { id, status: r.status }, data });
    if (res.count !== 1) throw new LeaveError("Someone else has just acted on this request. Refresh to see it.");

    if (decision === "recommend") await notify(tx, await hrUserIds(), `${r.staff.firstName} ${r.staff.lastName}: ${typeName} leave recommended`, `By ${by}`, `/approvals?open=${id}`);
    if (decision === "approve" && applicant) await notify(tx, [applicant.id], `Your ${typeName} leave is approved`, `${r.workingDays} working days`, `/leave/${id}`);
    if (decision === "return" && applicant) await notify(tx, [applicant.id], `Your ${typeName} leave was sent back`, note!.trim(), `/leave/${id}`);
    await audit(tx, { actorUserId: user.userId, action: `leave.${decision}`, entity: "LeaveRequest", entityId: id, detail: { from: r.status, to: data.status, note: note ?? null } });
  });
}

/** Requests waiting for this person: their team's new requests, and (for HR) everything recommended. */
export async function waitingFor(user: CurrentUser) {
  const include = { type: true, staff: { include: { department: true } }, cover: true } as const;
  const [team, hr] = await Promise.all([
    db.leaveRequest.findMany({ where: { status: "SUBMITTED", staff: { supervisorId: user.staffId } }, include, orderBy: { submittedAt: "asc" } }),
    hasRole(user, "HR")
      ? db.leaveRequest.findMany({ where: { status: "RECOMMENDED", NOT: { staffId: user.staffId } }, include, orderBy: { submittedAt: "asc" } })
      : Promise.resolve([]),
  ]);
  return { team, hr };
}

/** Others in the same department away during these dates (helps the person deciding). */
export async function alsoAway(staffId: string, departmentId: string, firstDay: Date, lastDay: Date) {
  return db.leaveRequest.findMany({
    where: {
      staffId: { not: staffId }, staff: { departmentId }, status: { in: ["RECOMMENDED", "APPROVED"] },
      firstDay: { lte: lastDay }, lastDay: { gte: firstDay },
    },
    include: { staff: true, type: true },
    take: 5,
  });
}
