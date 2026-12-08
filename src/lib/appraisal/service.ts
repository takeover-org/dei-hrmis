import "server-only";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { hasRole, type CurrentUser } from "@/lib/auth/dal";
import { todayYmd } from "@/lib/dates";
import type { AppraisalStatus } from "@/generated/prisma/enums";
import { fyLabel, fyOf, MAX_TARGETS } from "./rules";

export class AppraisalError extends Error {}

export const currentFy = () => fyOf(todayYmd());

/** The Permanent Secretary's staff id: the appraiser for anyone with no Head of Unit (the heads themselves). */
async function psStaffId(): Promise<string | null> {
  const ps = await db.user.findFirst({ where: { active: true, roles: { has: "EXECUTIVE" }, staff: { status: "SERVING" } }, select: { staffId: true } });
  return ps?.staffId ?? null;
}

/** Who appraises a person: their Head of Unit, or the Permanent Secretary if they have none. */
export async function appraiserOf(staff: { id: string; supervisorId: string | null }): Promise<string | null> {
  if (staff.supervisorId) return staff.supervisorId;
  const ps = await psStaffId();
  return ps && ps !== staff.id ? ps : null;
}

async function userIdOfStaff(staffId: string | null) {
  if (!staffId) return null;
  return (await db.user.findUnique({ where: { staffId }, select: { id: true, active: true } }))?.id ?? null;
}

/** Starts this year's appraisal for the signed-in person (or returns the one already started). */
export async function startAppraisal(user: CurrentUser): Promise<string> {
  const fyStart = currentFy();
  const existing = await db.appraisal.findUnique({ where: { staffId_fyStart: { staffId: user.staffId, fyStart } } });
  if (existing) return existing.id;
  try {
    return await db.$transaction(async (tx) => {
      const a = await tx.appraisal.create({ data: { staffId: user.staffId, fyStart } });
      await audit(tx, { actorUserId: user.userId, action: "appraisal.start", entity: "Appraisal", entityId: a.id, detail: { fyStart } });
      return a.id;
    });
  } catch {
    // two taps at once: the unique key keeps one
    return (await db.appraisal.findUniqueOrThrow({ where: { staffId_fyStart: { staffId: user.staffId, fyStart } } })).id;
  }
}

export async function appraisalForViewer(user: CurrentUser, id: string) {
  const a = await db.appraisal.findUnique({
    where: { id },
    include: { staff: { include: { department: true, supervisor: true } }, targets: { where: { archivedAt: null }, orderBy: { position: "asc" } } },
  });
  if (!a) return null;
  const appraiserId = await appraiserOf(a.staff);
  const isOwner = a.staffId === user.staffId;
  const isAppraiser = appraiserId === user.staffId && !isOwner;
  const isHr = hasRole(user, "HR") && !isOwner;
  if (!isOwner && !isAppraiser && !isHr && !hasRole(user, "EXECUTIVE")) return null;
  const appraiser = appraiserId ? await db.staff.findUnique({ where: { id: appraiserId }, select: { firstName: true, lastName: true, jobTitle: true } }) : null;
  return {
    a, appraiser, isOwner, isAppraiser,
    can: {
      editTargets: isOwner && a.status === "PLANNING",
      agree: isAppraiser && a.status === "TARGETS_SENT",
      selfScore: isOwner && a.status === "TARGETS_AGREED",
      rate: isAppraiser && a.status === "SELF_DONE",
      comment: isOwner && a.status === "RATED",
      file: isHr && a.status === "RATED",
    },
  };
}

type Viewer = NonNullable<Awaited<ReturnType<typeof appraisalForViewer>>>;

async function load(user: CurrentUser, id: string, check: (v: Viewer) => boolean, why: string): Promise<Viewer> {
  const v = await appraisalForViewer(user, id);
  if (!v) throw new AppraisalError("You cannot act on this appraisal.");
  if (!check(v)) throw new AppraisalError(why);
  return v;
}

/** Moves the appraisal on, only if nobody else moved it first; writes the audit line and tells the right person. */
async function move(user: CurrentUser, v: Viewer, to: AppraisalStatus, action: string, data: Record<string, unknown>, notify?: { userId: string | null; title: string; body: string }[]) {
  await db.$transaction(async (tx) => {
    const res = await tx.appraisal.updateMany({ where: { id: v.a.id, status: v.a.status }, data: { status: to, ...data } });
    if (res.count !== 1) throw new AppraisalError("Someone else has just changed this appraisal. Refresh to see it.");
    const rows = (notify ?? []).filter((n) => n.userId).map((n) => ({ userId: n.userId!, title: n.title, body: n.body, link: `/appraisals/${v.a.id}` }));
    if (rows.length) await tx.notification.createMany({ data: rows });
    await audit(tx, { actorUserId: user.userId, action, entity: "Appraisal", entityId: v.a.id, detail: { from: v.a.status, to } });
  });
}

const name = (v: Viewer) => `${v.a.staff.firstName} ${v.a.staff.lastName}`;

export type TargetInput = { objective: string; measure: string };

/** Saves the targets while planning (old rows are archived, never deleted). With `send`, passes them to the appraiser. */
export async function saveTargets(user: CurrentUser, id: string, targets: TargetInput[], send: boolean) {
  const v = await load(user, id, (x) => x.can.editTargets, "The targets can no longer be changed.");
  const clean = targets.map((t) => ({ objective: t.objective.trim().slice(0, 300), measure: t.measure.trim().slice(0, 300) })).filter((t) => t.objective || t.measure);
  if (clean.length > MAX_TARGETS) throw new AppraisalError(`Keep it to ${MAX_TARGETS} targets or fewer.`);
  const half = clean.find((t) => !t.objective || !t.measure);
  if (half) throw new AppraisalError("Each target needs both what you will do and how it will be measured.");
  if (send && clean.length === 0) throw new AppraisalError("Add at least one target before sending.");
  const appraiserUser = await userIdOfStaff(await appraiserOf(v.a.staff));
  if (send && !appraiserUser) throw new AppraisalError("You have no appraiser in the system. Ask the HR office to set who you report to.");
  await db.$transaction(async (tx) => {
    const fresh = await tx.appraisal.findUniqueOrThrow({ where: { id } });
    if (fresh.status !== "PLANNING") throw new AppraisalError("Someone else has just changed this appraisal. Refresh to see it.");
    await tx.appraisalTarget.updateMany({ where: { appraisalId: id, archivedAt: null }, data: { archivedAt: new Date() } });
    if (clean.length) await tx.appraisalTarget.createMany({ data: clean.map((t, i) => ({ appraisalId: id, position: i + 1, ...t })) });
    await audit(tx, { actorUserId: user.userId, action: "appraisal.targets-save", entity: "Appraisal", entityId: id, detail: { count: clean.length } });
  });
  if (send) {
    await move(user, { ...v, a: { ...v.a, status: "PLANNING" } }, "TARGETS_SENT", "appraisal.targets-send", { targetsSentAt: new Date(), returnNote: null },
      [{ userId: appraiserUser, title: `${name(v)} sent appraisal targets`, body: `Financial year ${fyLabel(v.a.fyStart)}. Agree them or send them back.` }]);
  }
}

export async function decideTargets(user: CurrentUser, id: string, decision: "agree" | "return", note?: string) {
  const v = await load(user, id, (x) => x.can.agree, "These targets are not waiting for you.");
  if (decision === "return" && !note?.trim()) throw new AppraisalError("Say what should change.");
  const owner = await userIdOfStaff(v.a.staffId);
  if (decision === "agree") {
    await move(user, v, "TARGETS_AGREED", "appraisal.targets-agree", { targetsAgreedAt: new Date(), targetsAgreedById: user.userId },
      [{ userId: owner, title: "Your appraisal targets are agreed", body: "At the end of the year, score yourself against them." }]);
  } else {
    await move(user, v, "PLANNING", "appraisal.targets-return", { returnNote: note!.trim().slice(0, 500) },
      [{ userId: owner, title: "Your appraisal targets were sent back", body: note!.trim().slice(0, 200) }]);
  }
}

export type ScoreInput = Record<string, { score: number; note: string }>;

function checkScores(v: Viewer, scores: ScoreInput) {
  for (const t of v.a.targets) {
    const s = scores[t.id];
    if (!s || !Number.isInteger(s.score) || s.score < 1 || s.score > 5) throw new AppraisalError(`Give a score for every target ("${t.objective.slice(0, 40)}").`);
  }
}

export async function selfScore(user: CurrentUser, id: string, scores: ScoreInput) {
  const v = await load(user, id, (x) => x.can.selfScore, "You cannot score yourself on this appraisal now.");
  checkScores(v, scores);
  const appraiserUser = await userIdOfStaff(await appraiserOf(v.a.staff));
  await db.$transaction(async (tx) => {
    for (const t of v.a.targets) await tx.appraisalTarget.update({ where: { id: t.id }, data: { selfScore: scores[t.id].score, selfNote: scores[t.id].note.trim().slice(0, 500) || null } });
  });
  await move(user, v, "SELF_DONE", "appraisal.self-score", { selfDoneAt: new Date() },
    [{ userId: appraiserUser, title: `${name(v)} has scored their appraisal`, body: `Financial year ${fyLabel(v.a.fyStart)}. Add your scores.` }]);
}

export async function rate(user: CurrentUser, id: string, scores: ScoreInput, comment: string) {
  const v = await load(user, id, (x) => x.can.rate, "This appraisal is not waiting for your scores.");
  checkScores(v, scores);
  if (!comment.trim()) throw new AppraisalError("Add your overall comment.");
  const owner = await userIdOfStaff(v.a.staffId);
  const hr = await db.user.findMany({ where: { active: true, roles: { has: "HR" }, NOT: { staffId: v.a.staffId } }, select: { id: true } });
  await db.$transaction(async (tx) => {
    for (const t of v.a.targets) await tx.appraisalTarget.update({ where: { id: t.id }, data: { score: scores[t.id].score, note: scores[t.id].note.trim().slice(0, 500) || null } });
  });
  await move(user, v, "RATED", "appraisal.rate", { ratedAt: new Date(), ratedById: user.userId, appraiserComment: comment.trim().slice(0, 1000) }, [
    { userId: owner, title: "Your appraisal has been scored", body: "Read it and add your comment if you wish." },
    ...hr.map((h) => ({ userId: h.id, title: `${name(v)}'s appraisal is ready to file`, body: `Financial year ${fyLabel(v.a.fyStart)}` })),
  ]);
}

export async function addStaffComment(user: CurrentUser, id: string, comment: string) {
  const v = await load(user, id, (x) => x.can.comment, "You can no longer comment on this appraisal.");
  await db.$transaction(async (tx) => {
    const res = await tx.appraisal.updateMany({ where: { id, status: "RATED" }, data: { staffComment: comment.trim().slice(0, 1000) || null } });
    if (res.count !== 1) throw new AppraisalError("This appraisal has just been filed.");
    await audit(tx, { actorUserId: user.userId, action: "appraisal.staff-comment", entity: "Appraisal", entityId: v.a.id });
  });
}

export async function fileAppraisal(user: CurrentUser, id: string) {
  const v = await load(user, id, (x) => x.can.file, "This appraisal is not ready to file.");
  await move(user, v, "FILED", "appraisal.file", { filedAt: new Date(), filedById: user.userId },
    [{ userId: await userIdOfStaff(v.a.staffId), title: "Your appraisal has been filed", body: `Financial year ${fyLabel(v.a.fyStart)}` }]);
}

/** Appraisals waiting for this person: targets to agree and scores to give (as appraiser), and, for HR, ones to file. */
export async function appraisalsWaitingFor(user: CurrentUser) {
  const include = { staff: { include: { department: true } } } as const;
  const ps = hasRole(user, "EXECUTIVE");
  const [asAppraiser, toFile] = await Promise.all([
    db.appraisal.findMany({
      where: {
        status: { in: ["TARGETS_SENT", "SELF_DONE"] }, NOT: { staffId: user.staffId },
        staff: ps ? { OR: [{ supervisorId: user.staffId }, { supervisorId: null }] } : { supervisorId: user.staffId },
      },
      include, orderBy: { updatedAt: "asc" },
    }),
    hasRole(user, "HR") ? db.appraisal.findMany({ where: { status: "RATED", NOT: { staffId: user.staffId } }, include, orderBy: { ratedAt: "asc" } }) : Promise.resolve([]),
  ]);
  return [...asAppraiser, ...toFile];
}

/** Every serving person (or one team) with their appraisal for a year, if started. */
export async function appraisalBoard(fyStart: number, where: { supervisorId?: string } = {}) {
  const staff = await db.staff.findMany({
    where: { status: "SERVING", ...where },
    include: { department: true, supervisor: true, appraisals: { where: { fyStart }, select: { id: true, status: true } } },
    orderBy: [{ department: { name: "asc" } }, { firstName: "asc" }],
  });
  return staff.map((s) => ({ staff: s, appraisal: s.appraisals[0] ?? null }));
}
