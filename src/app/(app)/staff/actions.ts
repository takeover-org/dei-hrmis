"use server";
import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { hash } from "@node-rs/argon2";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/dal";
import { dateOf, isYmd } from "@/lib/dates";
import { resetTwoStep } from "@/lib/auth/twostep";
import { linkAppointed, RecruitmentError } from "@/lib/recruitment/service";
import { DOCUMENT_CATEGORIES, RESTRICTED_CATEGORIES, storeFile } from "@/lib/staff/files";
import type { Role } from "@/generated/prisma/enums";

export type StaffFormState = { error?: string; ok?: string; tempPassword?: string; staffId?: string; values?: Record<string, string> } | undefined;

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O or 1/I, so it can be read out over the phone
function tempPassword() {
  const pick = () => Array.from({ length: 4 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
  return `${pick()}-${pick()}-${pick()}`;
}

const optDate = z.string().optional().transform((v) => (v ? v : undefined)).refine((v) => v === undefined || isYmd(v), "Check the dates.");
const opt = z.string().optional().transform((v) => (v?.trim() ? v.trim() : null));

const StaffSchema = z.object({
  id: z.string().optional(),
  staffNo: z.string().trim().min(1, "Enter the staff number.").transform((s) => s.toUpperCase()),
  machineUserId: opt,
  firstName: z.string().trim().min(1, "Enter the first name."),
  lastName: z.string().trim().min(1, "Enter the last name."),
  otherNames: opt,
  gender: z.enum(["FEMALE", "MALE"], { message: "Choose female or male." }),
  dateOfBirth: optDate,
  phone: opt,
  email: z.string().trim().optional().transform((v) => (v ? v.toLowerCase() : null)).refine((v) => v === null || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v), "Check the email address."),
  address: opt,
  nextOfKinName: opt,
  nextOfKinPhone: opt,
  nextOfKinRelation: opt,
  jobTitle: z.string().trim().min(1, "Enter the job title."),
  salaryScale: z.string().regex(/^U[1-8]$/, "Choose a salary scale."),
  terms: z.enum(["PERMANENT", "CONTRACT", "PROBATION", "TEMPORARY"]),
  departmentId: z.string().min(1, "Choose a department."),
  unitId: opt,
  supervisorId: opt,
  dateJoined: z.string().refine(isYmd, "Enter the date of appointment."),
  confirmedOn: optDate,
  contractEndsOn: optDate,
});

const formValues = (form: FormData) => Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string").map(([k, v]) => [k, String(v)]));

export async function saveStaff(_: StaffFormState, form: FormData): Promise<StaffFormState> {
  const user = await requireRole("HR");
  const values = formValues(form);
  const parsed = StaffSchema.safeParse(values);
  if (!parsed.success) return { error: parsed.error.issues[0].message, values };
  const v = parsed.data;
  if (v.terms === "CONTRACT" && !v.contractEndsOn) return { error: "Enter the date the contract ends.", values };
  if (v.supervisorId && v.supervisorId === v.id) return { error: "A person cannot report to themselves.", values };
  const clash = await db.staff.findFirst({
    where: { NOT: v.id ? { id: v.id } : undefined, OR: [{ staffNo: v.staffNo }, ...(v.email ? [{ email: v.email }] : []), ...(v.machineUserId ? [{ machineUserId: v.machineUserId }] : [])] },
  });
  if (clash) return { error: `${clash.firstName} ${clash.lastName} already has that staff number, email or fingerprint number.`, values };

  const roles: Role[] = ["STAFF", ...(["HEAD_OF_UNIT", "HR", "EXECUTIVE", "ADMIN"] as Role[]).filter((r) => form.get(`role_${r}`) === "on")];
  const data = {
    staffNo: v.staffNo, machineUserId: v.machineUserId, firstName: v.firstName, lastName: v.lastName, otherNames: v.otherNames, gender: v.gender,
    dateOfBirth: v.dateOfBirth ? dateOf(v.dateOfBirth) : null, phone: v.phone, email: v.email, address: v.address,
    nextOfKinName: v.nextOfKinName, nextOfKinPhone: v.nextOfKinPhone, nextOfKinRelation: v.nextOfKinRelation,
    jobTitle: v.jobTitle, salaryScale: v.salaryScale, terms: v.terms, departmentId: v.departmentId, unitId: v.unitId, supervisorId: v.supervisorId,
    dateJoined: dateOf(v.dateJoined), confirmedOn: v.confirmedOn ? dateOf(v.confirmedOn) : null, contractEndsOn: v.contractEndsOn ? dateOf(v.contractEndsOn) : null,
    updatedById: user.userId,
  };

  if (v.id) {
    await db.$transaction(async (tx) => {
      await tx.staff.update({ where: { id: v.id }, data });
      const acct = await tx.user.findUnique({ where: { staffId: v.id } });
      if (acct) await tx.user.update({ where: { id: acct.id }, data: { roles } });
      await audit(tx, { actorUserId: user.userId, action: "staff.update", entity: "Staff", entityId: v.id, detail: { roles } });
    });
    revalidatePath("/staff");
    return { ok: "Saved.", staffId: v.id, values };
  }

  const pw = tempPassword();
  const applicantId = values.applicantId || null;
  let created;
  try {
    created = await db.$transaction(async (tx) => {
      const s = await tx.staff.create({ data: { ...data, createdById: user.userId } });
      await tx.user.create({ data: { staffId: s.id, passwordHash: await hash(pw), roles, mustChangePassword: true } });
      await audit(tx, { actorUserId: user.userId, action: "staff.create", entity: "Staff", entityId: s.id, detail: { roles, applicantId } });
      if (applicantId) await linkAppointed(tx, user.userId, applicantId, s.id);
      return s;
    });
  } catch (e) {
    if (e instanceof RecruitmentError) return { error: e.message, values };
    throw e;
  }
  revalidatePath("/staff");
  revalidatePath("/recruitment");
  return { ok: `${created.firstName} ${created.lastName} has been added.`, tempPassword: pw, staffId: created.id };
}

const EndSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["RETIRED", "RESIGNED", "DISMISSED", "TRANSFERRED", "CONTRACT_ENDED", "DECEASED"], { message: "Choose why the person is leaving." }),
  leftOn: z.string().refine(isYmd, "Enter the last day of service."),
  leftReason: z.string().trim().min(3, "Add a short note for the record."),
});

/** Ends employment: the record is kept, the account is switched off, sessions end. Nothing is deleted. */
export async function endEmployment(_: StaffFormState, form: FormData): Promise<StaffFormState> {
  const user = await requireRole("HR");
  const parsed = EndSchema.safeParse(formValues(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const v = parsed.data;
  if (v.id === user.staffId) return { error: "Another HR officer must record your own departure." };
  await db.$transaction(async (tx) => {
    await tx.staff.update({ where: { id: v.id }, data: { status: v.status, leftOn: dateOf(v.leftOn), leftReason: v.leftReason, updatedById: user.userId } });
    const acct = await tx.user.findUnique({ where: { staffId: v.id } });
    if (acct) {
      await tx.user.update({ where: { id: acct.id }, data: { active: false } });
      await tx.session.updateMany({ where: { userId: acct.id, revokedAt: null }, data: { revokedAt: new Date() } });
    }
    await audit(tx, { actorUserId: user.userId, action: "staff.end", entity: "Staff", entityId: v.id, detail: { status: v.status, leftOn: v.leftOn } });
  });
  revalidatePath("/staff");
  return { ok: "Recorded. Their account is switched off and their record is kept." };
}

export async function resetPassword(_: StaffFormState, form: FormData): Promise<StaffFormState> {
  const user = await requireRole("HR");
  const id = String(form.get("id") ?? "");
  const acct = await db.user.findUnique({ where: { staffId: id } });
  if (!acct) return { error: "This person has no account." };
  const pw = tempPassword();
  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: acct.id }, data: { passwordHash: await hash(pw), mustChangePassword: true, failedAttempts: 0, lockedUntil: null } });
    await tx.session.updateMany({ where: { userId: acct.id, revokedAt: null }, data: { revokedAt: new Date() } });
    await audit(tx, { actorUserId: user.userId, action: "auth.password-reset", entity: "User", entityId: acct.id });
  });
  return { ok: "Password reset. Give the person this temporary password; they choose their own at first sign-in.", tempPassword: pw };
}

/** Lost phone: switches the person's two-step sign-in off. They set it up again at their next sign-in. */
export async function resetTwoStepAction(_: StaffFormState, form: FormData): Promise<StaffFormState> {
  const user = await requireRole("HR");
  const id = String(form.get("id") ?? "");
  if (id === user.staffId) return { error: "Another HR officer or the system administrator must reset your own two-step sign-in." };
  const acct = await db.user.findUnique({ where: { staffId: id } });
  if (!acct?.totpEnabledAt) return { error: "Two-step sign-in is not on for this person." };
  await resetTwoStep(user.userId, acct.id);
  revalidatePath("/staff");
  return { ok: "Two-step sign-in reset. They set it up again on their phone the next time they sign in." };
}

export async function uploadFile(_: StaffFormState, form: FormData): Promise<StaffFormState> {
  const user = await requireRole("HR");
  const staffId = String(form.get("staffId") ?? "");
  const category = String(form.get("category") ?? "");
  const title = String(form.get("title") ?? "").trim() || category;
  const file = form.get("file");
  if (!(DOCUMENT_CATEGORIES as readonly string[]).includes(category)) return { error: "Choose what kind of document it is." };
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a file to add." };
  if (!(await db.staff.findUnique({ where: { id: staffId } }))) return { error: "That person was not found." };
  let stored;
  try {
    stored = await storeFile(file);
  } catch (e) {
    return { error: (e as Error).message };
  }
  await db.$transaction(async (tx) => {
    const d = await tx.staffDocument.create({ data: { staffId, category, title: title.slice(0, 120), ...stored, restricted: RESTRICTED_CATEGORIES.has(category), uploadedById: user.userId } });
    await audit(tx, { actorUserId: user.userId, action: "file.add", entity: "StaffDocument", entityId: d.id, detail: { staffId, category } });
  });
  revalidatePath("/staff");
  return { ok: "File added." };
}

export async function archiveFile(_: StaffFormState, form: FormData): Promise<StaffFormState> {
  const user = await requireRole("HR");
  const id = String(form.get("id") ?? "");
  const reason = String(form.get("reason") ?? "").trim();
  if (reason.length < 3) return { error: "Say why the file is being removed." };
  await db.$transaction(async (tx) => {
    await tx.staffDocument.update({ where: { id }, data: { archivedAt: new Date(), archiveReason: reason } });
    await audit(tx, { actorUserId: user.userId, action: "file.archive", entity: "StaffDocument", entityId: id, detail: { reason } });
  });
  revalidatePath("/staff");
  return { ok: "File removed from the list. It is kept in the archive." };
}
