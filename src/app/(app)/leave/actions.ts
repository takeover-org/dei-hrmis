"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth/dal";
import { isYmd } from "@/lib/dates";
import { applyLeave, decide, LeaveError, type Decision } from "@/lib/leave/service";

export type LeaveFormState = { error?: string; values?: Record<string, string> } | undefined;

const Apply = z.object({
  typeCode: z.string().min(1, "Choose a type of leave."),
  firstDay: z.string().refine(isYmd, "Choose your first day off."),
  returnDay: z.string().refine(isYmd, "Choose the day you are back at work."),
  coverStaffId: z.string().optional(),
  note: z.string().max(500, "Keep the note under 500 characters.").optional(),
  idempotencyKey: z.string().min(10),
});

export async function applyAction(_: LeaveFormState, form: FormData): Promise<LeaveFormState> {
  const user = await requireUser();
  const values = Object.fromEntries([...form.entries()].map(([k, v]) => [k, String(v)]));
  const parsed = Apply.safeParse(values);
  if (!parsed.success) return { error: parsed.error.issues[0].message, values };
  let id: string;
  try {
    id = (await applyLeave(user, parsed.data)).id;
  } catch (e) {
    if (e instanceof LeaveError) return { error: e.message, values };
    throw e;
  }
  revalidatePath("/", "layout");
  redirect(`/leave/${id}?sent=1`);
}

export type DecideState = { error?: string } | undefined;

const Decide = z.object({ id: z.string().min(1), decision: z.enum(["recommend", "approve", "return", "cancel"]), note: z.string().max(500).optional(), back: z.string().optional() });

export async function decideAction(_: DecideState, form: FormData): Promise<DecideState> {
  const user = await requireUser();
  const parsed = Decide.safeParse(Object.fromEntries([...form.entries()].map(([k, v]) => [k, String(v)])));
  if (!parsed.success) return { error: "Something was missing. Try again." };
  try {
    await decide(user, parsed.data.id, parsed.data.decision as Decision, parsed.data.note);
  } catch (e) {
    if (e instanceof LeaveError) return { error: e.message };
    throw e;
  }
  revalidatePath("/", "layout");
  const back = parsed.data.back?.startsWith("/") ? parsed.data.back : `/leave/${parsed.data.id}`;
  redirect(`${back}${back.includes("?") ? "&" : "?"}done=${parsed.data.decision}`);
}
