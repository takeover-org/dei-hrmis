import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/dal";
import { SignInFrame } from "@/components/SignInFrame";
import { SignInForm } from "./SignInForm";

// Every page here depends on who is signed in, so it renders per request (Next.js 16 "instant" opt-out).
export const instant = false;

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage() {
  if (await getCurrentUser()) redirect("/");
  return <SignInFrame><SignInForm /></SignInFrame>;
}
