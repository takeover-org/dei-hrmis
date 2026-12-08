import { expect, type Page } from "@playwright/test";
import { codeFor, stepAt } from "../../src/lib/auth/totp";

// Sample accounts from prisma/seed.ts (all made up).
export const PASSWORD = "Sample-Pass-2026";
export const SAMPLE_TWO_STEP_KEY = "DEISAMPLEKEYFORTHEPITCHDEMOONLY2";
export const GRACE = "DEI/0116", SARAH = "DEI/0115", PETER = "DEI/0117", JOSEPH = "DEI/0118";
export const AGNES = "DEI/0094", ROBERT = "DEI/0095", CHARLES = "DEI/0091";

// A code works once per account, so remember the last 30-second step used for each and move on to the next one.
const lastStep = new Map<string, number>();

/** The next unused code for a key, waiting for the next 30 seconds if both allowed codes are used up. */
export async function nextCode(account: string, key = SAMPLE_TWO_STEP_KEY): Promise<string> {
  let step = Math.max(stepAt(Date.now()), (lastStep.get(account) ?? -1) + 1);
  while (step > stepAt(Date.now()) + 1) await new Promise((r) => setTimeout(r, 1000));
  step = Math.max(step, stepAt(Date.now()));
  lastStep.set(account, step);
  return codeFor(key, step);
}

/** Signs in; for HR and the Permanent Secretary it also gives the code from the sample key. */
export async function signIn(page: Page, staffNo: string, password = PASSWORD) {
  await page.context().clearCookies();
  await page.goto("/sign-in");
  await page.getByLabel("Staff number or email").fill(staffNo);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/sign-in"));
  if (new URL(page.url()).pathname === "/two-step") {
    await expect(page.getByRole("heading", { name: "Enter your code" })).toBeVisible();
    // if the test runner restarted, it no longer knows the last code used; a refused code just moves on to the next one
    for (let attempt = 0; attempt < 3; attempt++) {
      await page.getByLabel("Code").fill(await nextCode(staffNo));
      await page.getByRole("button", { name: "Continue" }).click();
      const done = await page.waitForURL((u) => u.pathname !== "/two-step", { timeout: 5000 }).then(() => true, () => false);
      if (done) return;
    }
    throw new Error(`two-step code refused three times for ${staffNo}`);
  }
}
