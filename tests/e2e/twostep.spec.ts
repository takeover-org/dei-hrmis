import { test, expect } from "@playwright/test";
import { AGNES, CHARLES, nextCode, PASSWORD, ROBERT, signIn } from "./helpers";

test.describe.configure({ mode: "serial" });
test.beforeEach(({}, info) => {
  test.skip(info.project.name === "phone", "these change shared accounts; they run once, at laptop size");
});

let setupKey = "";
let recovery: string[] = [];

async function passwordOnly(page: import("@playwright/test").Page, staffNo: string) {
  await page.context().clearCookies();
  await page.goto("/sign-in");
  await page.getByLabel("Staff number or email").fill(staffNo);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/two-step$/);
}

test("an HR officer must set up two-step sign-in, and nothing opens before the code", async ({ page }) => {
  await passwordOnly(page, ROBERT);
  await expect(page.getByRole("heading", { name: "Set up two-step sign-in" })).toBeVisible();
  await expect(page.getByRole("img", { name: "QR code for your authenticator app" })).toBeVisible();

  // a password alone opens nothing
  await page.goto("/staff");
  await expect(page).toHaveURL(/\/two-step$/);
  expect((await page.request.get("/attendance/report")).status()).toBe(404);
  await page.goto("/recruitment");
  await expect(page).toHaveURL(/\/two-step$/);

  setupKey = (await page.getByTestId("setup-key").textContent())!.replace(/\s/g, "");
  await page.getByLabel("Six-number code").fill("000000");
  await page.getByRole("button", { name: "Turn on and continue" }).click();
  await expect(page.locator(".err-box")).toContainText("not right");

  await page.getByLabel("Six-number code").fill(await nextCode(ROBERT, setupKey));
  await page.getByRole("button", { name: "Turn on and continue" }).click();
  await expect(page.getByRole("heading", { name: "Keep these recovery codes" })).toBeVisible();
  recovery = await page.getByRole("list", { name: "Recovery codes" }).getByRole("listitem").allTextContents();
  expect(recovery).toHaveLength(8);
  await page.getByRole("link", { name: "I have kept them. Continue" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { name: "Needs your attention" })).toBeVisible();
});

test("a recovery code works once", async ({ page }) => {
  await passwordOnly(page, ROBERT);
  await page.getByLabel("Code").fill(recovery[0]);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("status")).toContainText("7 recovery codes left");

  await passwordOnly(page, ROBERT);
  await page.getByLabel("Code").fill(recovery[0]);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.locator(".err-box")).toContainText("not right");
  await page.getByLabel("Code").fill(await nextCode(ROBERT, setupKey));
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("five wrong codes end the sign-in", async ({ page }) => {
  await passwordOnly(page, CHARLES);
  for (let i = 0; i < 5; i++) {
    await page.getByLabel("Code").fill(i % 2 ? "111111" : "999999");
    await Promise.all([page.waitForResponse((r) => r.request().method() === "POST"), page.getByRole("button", { name: "Continue" }).click()]);
    await expect(page.locator(".err-box")).toBeVisible();
  }
  await expect(page.locator(".err-box")).toContainText("Too many wrong codes");
  await page.goto("/");
  await expect(page).toHaveURL(/\/sign-in$/);
});

test("HR resets a lost phone; the person sets it up again", async ({ page }) => {
  await signIn(page, AGNES);
  await page.goto("/staff?q=Kizza");
  await page.getByRole("link", { name: /Robert Kizza/ }).first().click();
  await expect(page.getByText("two-step on")).toBeVisible();
  await page.getByRole("button", { name: "Reset two-step sign-in" }).click();
  await expect(page.getByRole("status")).toContainText("Two-step sign-in reset");

  await passwordOnly(page, ROBERT);
  await expect(page.getByRole("heading", { name: "Set up two-step sign-in" })).toBeVisible();
});
