"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/dal";
import { MAX_TARGETS } from "@/lib/appraisal/rules";
import {
  addStaffComment, AppraisalError, decideTargets, fileAppraisal, rate, saveTargets, selfScore, startAppraisal, type ScoreInput,
} from "@/lib/appraisal/service";

export type AppraisalState = { error?: string; ok?: string } | undefined;

export async function startAppraisalAction() {
  const user = await requireUser();
  const id = await startAppraisal(user);
  redirect(`/appraisals/${id}`);
}

/** Runs one step; known problems come back as a message on the form, and the page reloads with a note on success. */
async function step(id: string, done: string, fn: () => Promise<void>): Promise<AppraisalState> {
  try {
    await fn();
  } catch (e) {
    if (e instanceof AppraisalError) return { error: e.message };
    throw e;
  }
  revalidatePath("/", "layout");
  redirect(`/appraisals/${id}?done=${done}`);
}

function readScores(form: FormData, prefix: string): ScoreInput {
  const out: ScoreInput = {};
  for (const [k, v] of form.entries()) {
    if (k.startsWith(`${prefix}score_`)) {
      const tid = k.slice(`${prefix}score_`.length);
      out[tid] = { score: Number(v), note: String(form.get(`${prefix}note_${tid}`) ?? "") };
    }
  }
  return out;
}

export async function saveTargetsAction(_: AppraisalState, form: FormData): Promise<AppraisalState> {
  const user = await requireUser();
  const id = String(form.get("id") ?? "");
  const send = form.get("send") === "1";
  const targets = Array.from({ length: MAX_TARGETS }, (_, i) => ({ objective: String(form.get(`objective_${i}`) ?? ""), measure: String(form.get(`measure_${i}`) ?? "") }));
  return step(id, send ? "sent" : "saved", () => saveTargets(user, id, targets, send));
}

export async function decideTargetsAction(_: AppraisalState, form: FormData): Promise<AppraisalState> {
  const user = await requireUser();
  const id = String(form.get("id") ?? "");
  const decision = form.get("decision") === "return" ? "return" : "agree";
  return step(id, decision === "agree" ? "agreed" : "returned", () => decideTargets(user, id, decision, String(form.get("note") ?? "")));
}

export async function selfScoreAction(_: AppraisalState, form: FormData): Promise<AppraisalState> {
  const user = await requireUser();
  const id = String(form.get("id") ?? "");
  return step(id, "scored", () => selfScore(user, id, readScores(form, "")));
}

export async function rateAction(_: AppraisalState, form: FormData): Promise<AppraisalState> {
  const user = await requireUser();
  const id = String(form.get("id") ?? "");
  return step(id, "rated", () => rate(user, id, readScores(form, ""), String(form.get("comment") ?? "")));
}

export async function staffCommentAction(_: AppraisalState, form: FormData): Promise<AppraisalState> {
  const user = await requireUser();
  const id = String(form.get("id") ?? "");
  return step(id, "commented", () => addStaffComment(user, id, String(form.get("comment") ?? "")));
}

export async function fileAppraisalAction(_: AppraisalState, form: FormData): Promise<AppraisalState> {
  const user = await requireUser();
  const id = String(form.get("id") ?? "");
  return step(id, "filed", () => fileAppraisal(user, id));
}
