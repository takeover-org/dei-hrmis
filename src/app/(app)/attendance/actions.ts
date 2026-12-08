"use server";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/dal";
import { isYmd } from "@/lib/dates";
import { confirmDay, importScans } from "@/lib/attendance/service";

export type ImportState =
  | { error?: string; done?: { rowsRead: number; daysMatched: number; unmatched: string[]; problems: string[] } }
  | undefined;

const MAX_BYTES = 5 * 1024 * 1024;

export async function importAction(_: ImportState, form: FormData): Promise<ImportState> {
  const user = await requireRole("HR");
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose the file exported from the fingerprint machine." };
  if (file.size > MAX_BYTES) return { error: "The file is larger than 5 MB. Export one month at a time." };
  const text = await file.text();
  if (text.includes("\u0000")) return { error: "This does not look like an attendance file. Use the 1_attlog.dat file from the machine's USB download, or a CSV export." };
  const r = await importScans(user, file.name, text);
  if (!r.ok) return { error: r.problems[0] ?? "Nothing could be read from the file." };
  revalidatePath("/", "layout");
  return { done: { rowsRead: r.rowsRead, daysMatched: r.daysMatched, unmatched: r.unmatched, problems: r.problems } };
}

export async function confirmAction(form: FormData) {
  const user = await requireRole("HEAD_OF_UNIT");
  const day = String(form.get("day") ?? "");
  if (!isYmd(day)) return;
  await confirmDay(user, day);
  revalidatePath("/attendance");
}
