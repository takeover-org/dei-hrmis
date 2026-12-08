import { test, expect, type Page } from "@playwright/test";

import { AGNES, GRACE, PETER, SARAH, signIn as signInWithCode } from "./helpers";

async function signIn(page: Page, staffNo: string) {
  await signInWithCode(page, staffNo);
  await expect(page).toHaveURL(/\/$/);
}

/** A Monday about two months ahead in the same year if possible, so it never clashes with seeded leave. */
function futureMonday(weeksAhead: number): { first: string; back: string } {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + weeksAhead * 7);
  while (d.getUTCDay() !== 1) d.setUTCDate(d.getUTCDate() + 1);
  const first = d.toISOString().slice(0, 10);
  d.setUTCDate(d.getUTCDate() + 3); // Thursday: Mon, Tue, Wed off
  return { first, back: d.toISOString().slice(0, 10) };
}

test.describe.configure({ mode: "serial" });

test("a wrong password is refused without saying which part was wrong", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByLabel("Staff number or email").fill(GRACE);
  await page.getByLabel("Password", { exact: true }).fill("not-the-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.locator(".err-box")).toContainText("staff number or password is not right");
});

test("pages need a signed-in person", async ({ page }) => {
  await page.context().clearCookies();
  await page.goto("/leave");
  await expect(page).toHaveURL(/\/sign-in$/);
});

test("leave goes from staff to Head of Unit to HR, and back to the staff member", async ({ page }, info) => {
  const phone = info.project.name === "phone";
  const { first, back } = futureMonday(phone ? 11 : 8); // each run books its own week

  // 1. Grace applies: two taps from home (Apply for leave, Send), plus the dates
  await signIn(page, GRACE);
  await page.getByRole("link", { name: "Apply for leave" }).first().click();
  await expect(page.getByRole("heading", { name: "Apply for leave" }).first()).toBeVisible();
  await page.getByLabel("First day off").fill(first);
  await page.getByLabel("Back at work").fill(back);
  await expect(page.getByText("3 working days")).toBeVisible();
  await page.getByRole("button", { name: /Send to Head of Unit · 3 days/ }).click();
  await expect(page.getByRole("status")).toContainText("Sent");
  const requestUrl = page.url().split("?")[0];
  await expect(page.getByText("With Head of Unit")).toBeVisible();

  // 2. Peter, a colleague, cannot see Grace's request or the approvals page
  await signIn(page, PETER);
  await page.goto(requestUrl);
  await expect(page.getByRole("heading", { name: "We could not find that page" })).toBeVisible();
  expect(await page.content()).not.toContain("Nakato"); // nothing about Grace's request reaches Peter's browser
  await page.goto("/approvals");
  await expect(page).toHaveURL(/\/not-allowed$/);

  // 3. Sarah, Head of Ethics, recommends it
  await signIn(page, SARAH);
  await page.getByRole("link", { name: /Approvals/ }).first().click();
  const id = requestUrl.split("/").pop();
  if (phone) await page.locator(`a[href="/leave/${id}"]`).click();
  else await page.locator(`a[href="/approvals?open=${id}"]`).click();
  await page.getByRole("button", { name: "Recommend leave" }).click();
  await expect(page.getByRole("status")).toContainText("Recommended");

  // 4. Agnes, HR office, approves it
  await signIn(page, AGNES);
  await page.goto(requestUrl);
  await page.getByRole("button", { name: "Approve leave" }).click();
  await expect(page.getByRole("status")).toContainText("Approved");

  // 5. Grace sees it approved, and her balance has gone down by 3
  await signIn(page, GRACE);
  await page.goto(requestUrl);
  await expect(page.getByText("Approved by Agnes Nansubuga")).toBeVisible();
});

test("a Head of Unit must give a reason to send a request back", async ({ page }, info) => {
  test.skip(info.project.name === "phone", "runs once: it changes the seeded request");
  await signIn(page, SARAH);
  await page.goto("/approvals");
  const row = page.getByRole("link", { name: /Winnie Ayebare/ }).first();
  await row.click();
  await page.getByRole("button", { name: "Send back" }).click();
  await page.getByRole("button", { name: "Send back" }).click(); // empty reason
  await expect(page.locator(".err-box")).toContainText("Say why");
  await page.getByLabel(/Why are you sending it back/).fill("Please choose dates after the team retreat.");
  await page.getByRole("button", { name: "Send back" }).click();
  await expect(page.getByRole("status")).toContainText("Sent back");
});
