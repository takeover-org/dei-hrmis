import "server-only";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import type { CurrentUser } from "@/lib/auth/dal";
import { dateOf, todayYmd, type Ymd } from "@/lib/dates";
import { storeFile } from "@/lib/staff/files";
import type { ApplicantStage, Gender, Terms, VacancyStatus } from "@/generated/prisma/enums";

// Recruitment is the HR office's work (the Permanent Secretary can look). Applicants are not staff:
// their details stay here, and only an appointed applicant becomes a staff record.

export class RecruitmentError extends Error {}

export const STAGE_WORDS: Record<ApplicantStage, string> = {
  APPLIED: "Applied", SHORTLISTED: "Shortlisted", INTERVIEWED: "Interviewed", APPOINTED: "Appointed", NOT_TAKEN: "Not taken", WITHDRAWN: "Withdrew",
};
export const STAGE_PILL: Record<ApplicantStage, string> = {
  APPLIED: "pill-plain", SHORTLISTED: "pill-amber", INTERVIEWED: "pill-amber", APPOINTED: "pill-green", NOT_TAKEN: "pill-plain", WITHDRAWN: "pill-plain",
};
export const VACANCY_WORDS: Record<VacancyStatus, string> = { OPEN: "Open", CLOSED: "Closed, choosing", FILLED: "Filled", CANCELLED: "Cancelled" };

/** Where an applicant can go next. Appointing happens by adding them as staff (see linkAppointed). */
export const NEXT_STAGES: Record<ApplicantStage, ApplicantStage[]> = {
  APPLIED: ["SHORTLISTED", "NOT_TAKEN", "WITHDRAWN"],
  SHORTLISTED: ["INTERVIEWED", "NOT_TAKEN", "WITHDRAWN"],
  INTERVIEWED: ["NOT_TAKEN", "WITHDRAWN"],
  APPOINTED: [],
  NOT_TAKEN: [],
  WITHDRAWN: [],
};

export type VacancyInput = { title: string; departmentId: string; salaryScale: string; terms: Terms; posts: number; closesOn: Ymd; notes: string | null };

export async function createVacancy(user: CurrentUser, v: VacancyInput) {
  if (!(await db.department.findUnique({ where: { id: v.departmentId } }))) throw new RecruitmentError("Choose a department.");
  return db.$transaction(async (tx) => {
    const r = await tx.vacancy.create({ data: { ...v, closesOn: dateOf(v.closesOn), createdById: user.userId } });
    await audit(tx, { actorUserId: user.userId, action: "vacancy.create", entity: "Vacancy", entityId: r.id });
    return r;
  });
}

const VACANCY_MOVES: Record<VacancyStatus, VacancyStatus[]> = { OPEN: ["CLOSED", "CANCELLED"], CLOSED: ["OPEN", "FILLED", "CANCELLED"], FILLED: [], CANCELLED: [] };

export async function setVacancyStatus(user: CurrentUser, id: string, to: VacancyStatus, note: string) {
  const v = await db.vacancy.findUnique({ where: { id } });
  if (!v) throw new RecruitmentError("That vacancy was not found.");
  if (!VACANCY_MOVES[v.status].includes(to)) throw new RecruitmentError("That change is not possible now.");
  if (to === "CANCELLED" && note.trim().length < 3) throw new RecruitmentError("Say why the vacancy is cancelled.");
  await db.$transaction(async (tx) => {
    const res = await tx.vacancy.updateMany({ where: { id, status: v.status }, data: { status: to, statusNote: note.trim() || null } });
    if (res.count !== 1) throw new RecruitmentError("Someone else has just changed this vacancy. Refresh to see it.");
    await audit(tx, { actorUserId: user.userId, action: "vacancy.status", entity: "Vacancy", entityId: id, detail: { from: v.status, to } });
  });
}

export type ApplicantInput = { firstName: string; lastName: string; gender: Gender; phone: string | null; email: string | null; qualification: string; note: string | null };

export async function addApplicant(user: CurrentUser, vacancyId: string, a: ApplicantInput, cv: File | null) {
  const v = await db.vacancy.findUnique({ where: { id: vacancyId } });
  if (!v) throw new RecruitmentError("That vacancy was not found.");
  if (v.status === "FILLED" || v.status === "CANCELLED") throw new RecruitmentError("This vacancy is no longer taking applicants.");
  let stored: { storageKey: string; mimeType: string } | null = null;
  if (cv && cv.size > 0) {
    try {
      stored = await storeFile(cv);
    } catch (e) {
      throw new RecruitmentError((e as Error).message);
    }
  }
  return db.$transaction(async (tx) => {
    const r = await tx.applicant.create({ data: { vacancyId, ...a, cvKey: stored?.storageKey ?? null, cvMime: stored?.mimeType ?? null, createdById: user.userId } });
    await audit(tx, { actorUserId: user.userId, action: "applicant.add", entity: "Applicant", entityId: r.id, detail: { vacancyId } });
    return r;
  });
}

export async function moveApplicant(user: CurrentUser, id: string, to: ApplicantStage, extra: { interviewOn?: Ymd; interviewScore?: number; note?: string }) {
  const a = await db.applicant.findUnique({ where: { id }, include: { vacancy: true } });
  if (!a) throw new RecruitmentError("That applicant was not found.");
  if (a.vacancy.status === "CANCELLED") throw new RecruitmentError("This vacancy was cancelled.");
  if (!NEXT_STAGES[a.stage].includes(to)) throw new RecruitmentError("That step is not possible now.");
  if (to === "INTERVIEWED") {
    if (!extra.interviewOn) throw new RecruitmentError("Enter the interview date.");
    if (extra.interviewOn > todayYmd()) throw new RecruitmentError("The interview date cannot be in the future.");
    if (extra.interviewScore === undefined || !Number.isInteger(extra.interviewScore) || extra.interviewScore < 0 || extra.interviewScore > 100) throw new RecruitmentError("Enter the interview score, from 0 to 100.");
  }
  if ((to === "NOT_TAKEN" || to === "WITHDRAWN") && !extra.note?.trim()) throw new RecruitmentError("Add a short note for the record.");
  await db.$transaction(async (tx) => {
    const res = await tx.applicant.updateMany({
      where: { id, stage: a.stage },
      data: {
        stage: to,
        ...(to === "INTERVIEWED" ? { interviewOn: dateOf(extra.interviewOn!), interviewScore: extra.interviewScore } : {}),
        ...(extra.note?.trim() ? { note: extra.note.trim().slice(0, 500) } : {}),
      },
    });
    if (res.count !== 1) throw new RecruitmentError("Someone else has just changed this applicant. Refresh to see it.");
    await audit(tx, { actorUserId: user.userId, action: "applicant.move", entity: "Applicant", entityId: id, detail: { from: a.stage, to } });
  });
}

/** Can this applicant be appointed (added as staff)? Only after an interview, on a live vacancy, once. */
export async function appointable(id: string) {
  const a = await db.applicant.findUnique({ where: { id }, include: { vacancy: true } });
  if (!a || a.stage !== "INTERVIEWED" || a.staffId || a.vacancy.status === "CANCELLED" || a.vacancy.status === "FILLED") return null;
  return a;
}

/** Called inside the transaction that creates the staff record: marks the applicant appointed and links them. */
export async function linkAppointed(tx: Parameters<Parameters<typeof db.$transaction>[0]>[0], actorUserId: string, applicantId: string, staffId: string) {
  const res = await tx.applicant.updateMany({ where: { id: applicantId, stage: "INTERVIEWED", staffId: null }, data: { stage: "APPOINTED", staffId } });
  if (res.count !== 1) throw new RecruitmentError("This applicant has already been appointed or moved.");
  await audit(tx, { actorUserId, action: "applicant.appoint", entity: "Applicant", entityId: applicantId, detail: { staffId } });
}
