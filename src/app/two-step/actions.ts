"use server";
import { redirect } from "next/navigation";
import { getWaitingForCode } from "@/lib/auth/dal";
import { giveCode } from "@/lib/auth/twostep";

export type CodeState = { error?: string; signedOut?: boolean; recoveryCodes?: string[]; usedRecovery?: boolean; left?: number; next?: string } | undefined;

export async function giveCodeAction(_: CodeState, form: FormData): Promise<CodeState> {
  const w = await getWaitingForCode();
  if (!w) redirect("/sign-in");
  const code = String(form.get("code") ?? "").slice(0, 40);
  if (!code.trim()) return { error: "Enter the six numbers from the app." };
  const res = await giveCode(w.session.id, w.user.id, code);
  // after five wrong codes the session is already cancelled on the server; the cookie is left so this
  // message can show (changing cookies would reload the page) and it no longer opens anything
  if (!res.ok) return { error: res.error, signedOut: res.signedOut };
  const next = w.user.mustChangePassword ? "/change-password" : "/";
  if (res.recoveryCodes || res.usedRecovery) return { recoveryCodes: res.recoveryCodes, usedRecovery: res.usedRecovery, left: res.left, next };
  redirect(next);
}
