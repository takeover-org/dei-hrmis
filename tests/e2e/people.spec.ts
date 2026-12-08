import { test, expect } from "@playwright/test";
import { AGNES, CHARLES, GRACE, PETER, SARAH, signIn } from "./helpers";

const DENIS = "DEI/0120"; // Ethics Officer, reports to Sarah, no appraisal in the sample data

test.describe.configure({ mode: "serial" });
test.beforeEach(({}, info) => {
  test.skip(info.project.name === "phone", "these change shared data; they run once, at laptop size");
});

test("an appraisal goes from staff to appraiser and back, and the HR office files it", async ({ page }) => {
  await signIn(page, DENIS);
  await page.goto("/appraisals");
  await page.getByRole("button", { name: "Start your appraisal" }).click();
  await expect(page).toHaveURL(/\/appraisals\/[^/?]+$/);
  const url = page.url();
  await page.getByLabel("What you will do").fill("Hold integrity clinics in 4 ministries");
  await page.getByLabel("How it will be measured").fill("4 clinics with attendance lists by 30 June");
  await page.getByRole("button", { name: "Add another target" }).click();
  await page.getByLabel("What you will do").nth(1).fill("Answer public complaints within 14 days");
  await page.getByLabel("How it will be measured").nth(1).fill("Complaints register checked each quarter");
  await page.getByRole("button", { name: "Send to appraiser" }).click();
  await expect(page.getByRole("status")).toContainText("Sent to your appraiser");

  // a colleague cannot open it
  await signIn(page, PETER);
  await page.goto(url);
  await expect(page.getByRole("heading", { name: "We could not find that page" })).toBeVisible();
  expect(await page.content()).not.toContain("integrity clinics");

  await signIn(page, SARAH);
  await page.goto("/approvals");
  await expect(page.getByRole("region", { name: "Appraisals waiting for you" })).toContainText("Denis Ouma");
  await page.goto(url);
  await page.getByRole("button", { name: "Agree targets" }).click();
  await expect(page.getByRole("status")).toContainText("Targets agreed");

  await signIn(page, DENIS);
  await page.goto(url);
  await page.getByLabel("Your score").nth(0).selectOption("4");
  await page.getByLabel("Your score").nth(1).selectOption("4");
  await page.getByRole("button", { name: "Send my scores" }).click();
  await expect(page.getByRole("status")).toContainText("gone to your appraiser");

  await signIn(page, SARAH);
  await page.goto(url);
  await page.getByLabel("Your score for them").nth(0).selectOption("4");
  await page.getByRole("button", { name: "Send scores" }).click();
  await expect(page.locator(".err-box")).toContainText("Give a score for every target");
  await page.getByLabel("Your score for them").nth(0).selectOption("4");
  await page.getByLabel("Your score for them").nth(1).selectOption("3");
  await page.getByLabel("Overall comment").fill("Good work with the ministries.");
  await page.getByRole("button", { name: "Send scores" }).click();
  await expect(page.getByRole("status")).toContainText("Scores sent");

  await signIn(page, AGNES);
  await page.goto(url);
  await expect(page.getByText("3.5 of 5, Very good")).toBeVisible();
  await page.getByRole("button", { name: "File appraisal" }).click();
  await expect(page.getByRole("status")).toContainText("Filed");
});

test("recruitment: vacancy, applicant, shortlist, interview, then appointed as staff", async ({ page }) => {
  await signIn(page, AGNES);
  await page.goto("/recruitment/new");
  await page.getByLabel("Job title").fill("Records Assistant");
  await page.getByLabel("Department").selectOption({ label: "Finance and Administration" });
  await page.getByLabel("Salary scale").selectOption("U7");
  const close = new Date(Date.now() + 14 * 86_400_000).toISOString().slice(0, 10);
  await page.getByLabel("Applications close").fill(close);
  await page.getByRole("button", { name: "Add vacancy" }).click();
  await expect(page.getByRole("status")).toContainText("Vacancy added");
  const vacancyUrl = page.url().split("?")[0];

  await page.getByRole("link", { name: "Add applicant" }).first().click();
  await page.getByLabel("First name").fill("Test");
  await page.getByLabel("Last name").fill("Applicant");
  await page.getByLabel("Gender").selectOption("FEMALE");
  await page.getByLabel("Highest qualification").fill("Diploma in Records Management");
  await page.getByLabel(/CV or application letter/).setInputFiles({ name: "cv.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n% test cv\n%%EOF\n") });
  await page.getByRole("button", { name: "Add applicant" }).click();
  await expect(page.getByRole("status")).toContainText("Applicant added");

  await page.getByRole("link", { name: /Test Applicant/ }).click();
  const cvHref = await page.getByRole("link", { name: "Download CV of Test Applicant" }).getAttribute("href");
  expect((await page.request.get(cvHref!)).status()).toBe(200);
  await page.getByRole("button", { name: "Shortlist" }).click();
  await expect(page.getByRole("status")).toContainText("Shortlisted");
  await page.getByRole("button", { name: "Record interview" }).click();
  await page.getByLabel("Score (out of 100)").fill("80");
  await page.getByRole("button", { name: "Save interview" }).click();
  await expect(page.getByRole("status")).toContainText("Interview recorded");
  const applicantUrl = page.url().split("?")[0];

  await page.getByRole("link", { name: "Add as staff member" }).click();
  // getByRole only sees the visible page (Next.js keeps the previous page hidden for the Back button)
  await expect(page.getByRole("textbox", { name: "First name" })).toHaveValue("Test");
  await expect(page.getByRole("textbox", { name: "Job title" })).toHaveValue("Records Assistant");
  await page.getByLabel("Staff number").fill("DEI/0201");
  await page.getByLabel("Date of appointment").fill(close);
  await page.getByRole("button", { name: "Add staff member" }).click();
  await expect(page.getByText("has been added")).toBeVisible();

  await page.goto(applicantUrl);
  await expect(page.locator(".pill", { hasText: "Appointed" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Open their staff record" })).toBeVisible();

  // applicants' details are for the HR office and the Permanent Secretary only
  await signIn(page, GRACE);
  expect((await page.request.get(cvHref!)).status()).toBe(404);
  await page.goto(vacancyUrl);
  await expect(page).toHaveURL(/\/not-allowed$/);

  await signIn(page, CHARLES);
  await page.goto("/recruitment");
  await expect(page.getByRole("heading", { name: "Recruitment" }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "New vacancy" })).toHaveCount(0);
  expect((await page.request.get(cvHref!)).status()).toBe(200);
});
