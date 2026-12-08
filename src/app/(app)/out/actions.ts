"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth/dal";
import { isYmd } from "@/lib/dates";
import { applyOut, decideOut, OutError } from "@/lib/out/service";

export type OutFormState = { error?: string; values?: Record<string, string> } | undefined;

const Apply = z.object({
  kind: z.enum(["PERMISSION", "FIELD_DUTY"], { message: "Choose short permission or field duty." }),
  day: z.string().refine(isYmd, "Choose the date."),
  lastDay: z.string().optional().default(""),
  leaveAt: z.string().min(1, "Give the time you leave."),
  backAt: z.string().min(1, "Give the time you are back."),
  place: z.string().max(120),
  purpose: z.string().max(300),
  idempotencyKey: z.string().min(10),
});

export async function applyOutAction(_: OutFormState, form: FormData): Promise<OutFormState> {
  const user = await requireUser();
  const values = Object.fromEntries([...form.entries()].map(([k, v]) => [k, String(v)]));
  const parsed = Apply.safeParse(values);
  if (!parsed.success) return { error: parsed.error.issues[0].message, values };
  if (parsed.data.lastDay && !isYmd(parsed.data.lastDay)) return { error: "Check the last day.", values };
  let id: string;
  try {
    id = (await applyOut(user, parsed.data)).id;
  } catch (e) {
    if (e instanceof OutError) return { error: e.message, values };
    throw e;
  }
  revalidatePath("/", "layout");
  redirect(`/out/${id}?sent=1`);
}

export type OutDecideState = { error?: string } | undefined;

export async function decideOutAction(_: OutDecideState, form: FormData): Promise<OutDecideState> {
  const user = await requireUser();
  const id = String(form.get("id") ?? "");
  const decision = String(form.get("decision") ?? "");
  const note = String(form.get("note") ?? "");
  if (decision !== "approve" && decision !== "return" && decision !== "cancel") return { error: "Something was missing. Try again." };
  try {
    await decideOut(user, id, decision, note);
  } catch (e) {
    if (e instanceof OutError) return { error: e.message };
    throw e;
  }
  revalidatePath("/", "layout");
  const back = String(form.get("back") ?? "");
  const to = back.startsWith("/") ? back : `/out/${id}`;
  redirect(`${to}${to.includes("?") ? "&" : "?"}done=${decision}`);
}
