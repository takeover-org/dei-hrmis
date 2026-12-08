import { describe, expect, it } from "vitest";
import { annualEntitlementForYear, countWorkingDays, daysLeft, lastDayBefore, overlaps, returnDayAfter } from "./rules";

const none = new Set<string>();
const xmas = new Set(["2026-12-25", "2026-12-26"]); // Christmas Day, Boxing Day

describe("working days", () => {
  it("counts the drawing's real case: Mon 14 to Fri 18 Dec is 5 days, back Mon 21 Dec", () => {
    expect(countWorkingDays("2026-12-14", "2026-12-18", none)).toBe(5);
    expect(returnDayAfter("2026-12-18", none)).toBe("2026-12-21");
  });

  it("skips weekends", () => {
    expect(countWorkingDays("2026-12-11", "2026-12-14", none)).toBe(2); // Fri, Sat, Sun, Mon
  });

  it("skips public holidays", () => {
    // Mon 21 to Wed 30 Dec 2026, with Fri 25 Christmas (Sat 26 Boxing Day is a weekend anyway)
    expect(countWorkingDays("2026-12-21", "2026-12-30", xmas)).toBe(7);
  });

  it("returns 0 when the last day is before the first", () => {
    expect(countWorkingDays("2026-12-18", "2026-12-14", none)).toBe(0);
  });

  it("finds the last day off from the day back at work, skipping a weekend", () => {
    expect(lastDayBefore("2026-12-21", none)).toBe("2026-12-18");
  });

  it("back-at-work skips a holiday that falls right after the leave", () => {
    expect(returnDayAfter("2026-12-24", xmas)).toBe("2026-12-28");
  });
});

describe("annual entitlement (Standing Orders C-b 7, 8)", () => {
  it("gives the full entitlement to someone in post before the year", () => {
    expect(annualEntitlementForYear(30, 2026, "2019-03-12")).toBe(30);
  });
  it("gives completed months only to someone who joined during the year", () => {
    // joined 15 Jul 2026: Aug to Dec = 5 completed months -> 5 x 30 / 12 = 12.5 -> 12
    expect(annualEntitlementForYear(30, 2026, "2026-07-15")).toBe(12);
    // joined 1 Jul 2026: Jul to Dec = 6 months -> 15
    expect(annualEntitlementForYear(30, 2026, "2026-07-01")).toBe(15);
  });
  it("gives nothing for a year before the person joined", () => {
    expect(annualEntitlementForYear(30, 2025, "2026-07-01")).toBe(0);
  });
});

describe("days left", () => {
  const uses = [
    { typeCode: "ANNUAL", year: 2026, workingDays: 12, status: "APPROVED" },
    { typeCode: "ANNUAL", year: 2026, workingDays: 5, status: "SUBMITTED" },
    { typeCode: "ANNUAL", year: 2026, workingDays: 4, status: "RETURNED" },
    { typeCode: "ANNUAL", year: 2026, workingDays: 3, status: "CANCELLED" },
    { typeCode: "SICK", year: 2026, workingDays: 2, status: "APPROVED" },
    { typeCode: "ANNUAL", year: 2025, workingDays: 9, status: "APPROVED" },
  ];
  it("counts approved and waiting requests, not returned or cancelled ones", () => {
    expect(daysLeft({ entitlement: 30, typeCode: "ANNUAL", year: 2026, uses, adjustments: [] })).toBe(13);
  });
  it("adds carried-forward days", () => {
    const adjustments = [{ typeCode: "ANNUAL", year: 2026, days: 4 }];
    expect(daysLeft({ entitlement: 30, typeCode: "ANNUAL", year: 2026, uses, adjustments })).toBe(17);
  });
});

describe("overlap", () => {
  it("detects touching and nested ranges", () => {
    expect(overlaps("2026-12-14", "2026-12-18", "2026-12-18", "2026-12-20")).toBe(true);
    expect(overlaps("2026-12-14", "2026-12-18", "2026-12-15", "2026-12-16")).toBe(true);
    expect(overlaps("2026-12-14", "2026-12-18", "2026-12-19", "2026-12-20")).toBe(false);
  });
});
