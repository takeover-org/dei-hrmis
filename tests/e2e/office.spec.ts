import { test, expect } from "@playwright/test";

import { AGNES, CHARLES, GRACE, PETER, SARAH, signIn } from "./helpers";

const kampalaToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Kampala" }).format(new Date());

test.describe.configure({ mode: "serial" });
test.beforeEach(({}, info) => {
  test.skip(info.project.name === "phone", "office flows change shared data; they run once, at laptop size");
});

test("field duty goes from staff to Head of Unit and shows on the register", async ({ page }) => {
  await signIn(page, GRACE);
  await page.goto("/out/new");
  await page.getByLabel("Where").fill("Jinja City Council");
  await page.getByLabel("Why").fill("Ethics committee meeting");
  await page.getByRole("button", { name: "Send to Head of Unit" }).click();
  await expect(page.getByRole("status")).toContainText("Sent");
  const url = page.url().split("?")[0];

  await signIn(page, SARAH);
  await page.goto("/approvals");
  await expect(page.getByText("Jinja City Council")).toBeVisible();
  await page.goto(url);
  await page.getByRole("button", { name: "Approve" }).click();
  await expect(page.getByRole("status")).toContainText("Approved");

  await page.goto("/attendance");
  await expect(page.getByRole("row", { name: /Grace Nakato/ })).toContainText("Field duty, Jinja City Council");
});

test("HR adds the fingerprint file and the register fills from it", async ({ page }) => {
  await signIn(page, AGNES);
  await page.goto("/attendance/import");
  const day = kampalaToday();
  const [y, m, d] = day.split("-");
  const csv = `AC-No.,Name,Time\n0118,Joseph,${d}/${m}/${y} 07:41:00\n999,Unknown,${d}/${m}/${y} 07:50:00\n`;
  await page.getByLabel(/Fingerprint file/).setInputFiles({ name: "machine.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  await page.getByRole("button", { name: "Add file" }).click();
  await expect(page.getByRole("status")).toContainText("Added. 1 sign-in days");
  await expect(page.getByRole("status")).toContainText("machine numbers 999");

  // the file the BioPro SA40 saves to a USB flash drive: no headings, tab-separated
  const dat = `       118\t${day} 17:12:40\t1\t1\t1\t0\n`;
  await page.getByLabel(/Fingerprint file/).setInputFiles({ name: "1_attlog.dat", mimeType: "application/octet-stream", buffer: Buffer.from(dat) });
  await page.getByRole("button", { name: "Add file" }).click();
  await expect(page.getByRole("status")).toContainText("Added. 1 sign-in days from 1 rows");
});

test("HR adds a staff member, who must choose a password at first sign-in", async ({ page }) => {
  await signIn(page, AGNES);
  await page.goto("/staff/new");
  await page.getByLabel("First name").fill("Test");
  await page.getByLabel("Last name").fill("Officer");
  await page.getByLabel("Gender").selectOption("FEMALE");
  await page.getByLabel("Staff number").fill("DEI/0200");
  await page.getByLabel("Job title").fill("Ethics Officer");
  await page.getByLabel("Salary scale").selectOption("U5");
  await page.getByLabel("Department").selectOption({ label: "Ethics" });
  await page.getByLabel("Date of appointment").fill("2026-11-02");
  await page.getByRole("button", { name: "Add staff member" }).click();
  await expect(page.getByText("has been added")).toBeVisible();
  const temp = (await page.locator("p", { hasText: /^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/ }).textContent())!.trim();

  await signIn(page, "DEI/0200", temp);
  await expect(page).toHaveURL(/\/change-password$/);
  await page.getByLabel("New password").fill("a-long-new-password");
  await page.getByLabel("Type it again").fill("a-long-new-password");
  await page.getByRole("button", { name: "Save password" }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("staff files are private", async ({ page }) => {
  await signIn(page, AGNES);
  await page.goto("/staff?q=Grace");
  await page.getByRole("link", { name: /Grace Nakato/ }).first().click();
  await page.getByRole("tab", { name: "Files" }).click();
  const idCopy = await page.getByRole("link", { name: "Download National ID copy" }).getAttribute("href");
  const letter = await page.getByRole("link", { name: "Download Appointment letter" }).getAttribute("href");
  expect((await page.request.get(letter!)).status()).toBe(200);

  await signIn(page, GRACE);
  expect((await page.request.get(letter!)).status()).toBe(200); // her own file
  expect((await page.request.get(idCopy!)).status()).toBe(404); // restricted, even her own

  await signIn(page, PETER);
  expect((await page.request.get(letter!)).status()).toBe(404); // a colleague's file
  await page.goto("/staff");
  await expect(page).toHaveURL(/\/not-allowed$/);
});

test("HR home shows the office today; the Permanent Secretary sees it read-only", async ({ page }) => {
  await signIn(page, AGNES);
  await expect(page.getByRole("heading", { name: "Needs your attention" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "By department today" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Add staff member" }).first()).toBeVisible();

  await signIn(page, CHARLES);
  await expect(page.getByRole("heading", { name: "Things to know" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Add staff member" })).toHaveCount(0);
  await page.goto("/staff/new");
  await expect(page).toHaveURL(/\/not-allowed$/);
});
