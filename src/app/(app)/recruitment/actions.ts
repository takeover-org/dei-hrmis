"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/dal";
import { isYmd, todayYmd } from "@/lib/dates";
import { addApplicant, createVacancy, moveApplicant, RecruitmentError, setVacancyStatus } from "@/lib/recruitment/service";

export type RecState = { error?: string; values?: Record<string, string> } | undefined;

const values = (form: FormData) => Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string").map(([k, v]) => [k, String(v)]));
const opt = z.string().optional().transform((v) => (v?.trim() ? v.trim() : null));

const Vacancy = z.object({
  title: z.string().trim().min(2, "Enter the job title.").max(120),
  departmentId: z.string().min(1, "Choose a department."),
  salaryScale: z.string().regex(/^U[1-8]$/, "Choose a salary scale."),
  terms: z.enum(["PERMANENT", "CONTRACT", "PROBATION", "TEMPORARY"], { message: "Choose the terms." }),
  posts: z.coerce.number().int().min(1, "At least one post.").max(20, "Twenty posts at most."),
  closesOn: z.string().refine(isYmd, "Enter the closing date."),
  notes: opt,
});

export async function createVacancyAction(_: RecState, form: FormData): Promise<RecState> {
  const user = await requireRole("HR");
  const v = values(form);
  const parsed = Vacancy.safeParse(v);
  if (!parsed.success) return { error: parsed.error.issues[0].message, values: v };
  if (parsed.data.closesOn < todayYmd()) return { error: "The closing date cannot be in the past.", values: v };
  let id: string;
  try {
    id = (await createVacancy(user, parsed.data)).id;
  } catch (e) {
    if (e instanceof RecruitmentError) return { error: e.message, values: v };
    throw e;
  }
  revalidatePath("/recruitment");
  redirect(`/recruitment/${id}?done=created`);
}

export async function vacancyStatusAction(_: RecState, form: FormData): Promise<RecState> {
  const user = await requireRole("HR");
  const id = String(form.get("id") ?? "");
  const to = String(form.get("to") ?? "");
  if (!["OPEN", "CLOSED", "FILLED", "CANCELLED"].includes(to)) return { error: "Something was missing. Try again." };
  try {
    await setVacancyStatus(user, id, to as "OPEN" | "CLOSED" | "FILLED" | "CANCELLED", String(form.get("note") ?? ""));
  } catch (e) {
    if (e instanceof RecruitmentError) return { error: e.message };
    throw e;
  }
  revalidatePath("/recruitment");
  redirect(`/recruitment/${id}?done=${to.toLowerCase()}`);
}

const Applicant = z.object({
  firstName: z.string().trim().min(1, "Enter the first name.").max(60),
  lastName: z.string().trim().min(1, "Enter the last name.").max(60),
  gender: z.enum(["FEMALE", "MALE"], { message: "Choose female or male." }),
  phone: opt,
  email: z.string().trim().optional().transform((v) => (v ? v.toLowerCase() : null)).refine((v) => v === null || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v), "Check the email address."),
  qualification: z.string().trim().min(2, "Enter their highest qualification.").max(200),
  note: opt,
});

export async function addApplicantAction(_: RecState, form: FormData): Promise<RecState> {
  const user = await requireRole("HR");
  const vacancyId = String(form.get("vacancyId") ?? "");
  const v = values(form);
  const parsed = Applicant.safeParse(v);
  if (!parsed.success) return { error: parsed.error.issues[0].message, values: v };
  const cv = form.get("cv");
  try {
    await addApplicant(user, vacancyId, parsed.data, cv instanceof File ? cv : null);
  } catch (e) {
    if (e instanceof RecruitmentError) return { error: e.message, values: v };
    throw e;
  }
  revalidatePath("/recruitment");
  redirect(`/recruitment/${vacancyId}?done=added`);
}

export async function moveApplicantAction(_: RecState, form: FormData): Promise<RecState> {
  const user = await requireRole("HR");
  const id = String(form.get("id") ?? "");
  const vacancyId = String(form.get("vacancyId") ?? "");
  const to = String(form.get("to") ?? "");
  if (!["SHORTLISTED", "INTERVIEWED", "NOT_TAKEN", "WITHDRAWN"].includes(to)) return { error: "Something was missing. Try again." };
  const score = String(form.get("interviewScore") ?? "").trim();
  const day = String(form.get("interviewOn") ?? "");
  try {
    await moveApplicant(user, id, to as "SHORTLISTED", {
      interviewOn: isYmd(day) ? day : undefined,
      interviewScore: score === "" ? undefined : Number(score),
      note: String(form.get("note") ?? ""),
    });
  } catch (e) {
    if (e instanceof RecruitmentError) return { error: e.message };
    throw e;
  }
  revalidatePath("/recruitment");
  redirect(`/recruitment/${vacancyId}/${id}?done=${to.toLowerCase()}`);
}
