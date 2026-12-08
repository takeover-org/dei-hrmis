import type { Metadata } from "next";
import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { getCurrentUser, getWaitingForCode } from "@/lib/auth/dal";
import { pendingSecret } from "@/lib/auth/twostep";
import { groupKey, otpauthUrl } from "@/lib/auth/totp";
import { SignInFrame } from "@/components/SignInFrame";
import { TwoStepForm } from "./TwoStepForm";

export const instant = false;

export const metadata: Metadata = { title: "Two-step sign-in" };

export default async function TwoStepPage() {
  const w = await getWaitingForCode();
  if (!w) redirect((await getCurrentUser()) ? "/" : "/sign-in");
  const settingUp = !w.user.totpEnabledAt;
  let setup: { qr: string; key: string; link: string } | undefined;
  if (settingUp) {
    const secret = await pendingSecret(w.user.id);
    // the SVG is made here from our own link; it holds no user-typed text
    const link = otpauthUrl(secret, w.user.staff.staffNo);
    const qr = await QRCode.toString(link, { type: "svg", margin: 0, errorCorrectionLevel: "M" });
    setup = { qr, key: groupKey(secret), link };
  }
  return (
    <SignInFrame>
      <TwoStepForm firstName={w.user.staff.firstName} setup={setup} />
    </SignInFrame>
  );
}
