import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/dal";
import { ChangePasswordForm } from "./ChangePasswordForm";

// Every page here depends on who is signed in, so it renders per request (Next.js 16 "instant" opt-out).
export const instant = false;

export const metadata: Metadata = { title: "Choose your password" };

export default async function ChangePasswordPage() {
  const u = await requireUser();
  return (
    <div className="phone" style={{ paddingBottom: 24, maxWidth: 480 }}>
      <div className="flag"><i /><i /><i /></div>
      <header className="band">
        <h1 className="t-title">Choose your password</h1>
        <p className="sum">Welcome, {u.firstName}. Pick a password only you know.</p>
      </header>
      <main className="content"><ChangePasswordForm /></main>
    </div>
  );
}
