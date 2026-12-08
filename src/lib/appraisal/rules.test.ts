import { describe, expect, it } from "vitest";
import { fyLabel, fyOf, overallTenths, overallWord, showTenths } from "./rules";

describe("appraisal rules", () => {
  it("puts July to June in one financial year", () => {
    expect(fyOf("2026-06-30")).toBe(2025);
    expect(fyOf("2026-07-01")).toBe(2026);
    expect(fyOf("2027-01-15")).toBe(2026);
    expect(fyLabel(2026)).toBe("2026/27");
    expect(fyLabel(2099)).toBe("2099/00");
  });

  it("averages the appraiser's scores in tenths, ignoring blanks", () => {
    expect(overallTenths([4, 3, 3])).toBe(33);
    expect(overallTenths([5, 4])).toBe(45);
    expect(overallTenths([null, 2])).toBe(20);
    expect(overallTenths([])).toBeNull();
    expect(showTenths(33)).toBe("3.3");
    expect(overallWord(33)).toBe("Good");
    expect(overallWord(45)).toBe("Outstanding");
  });
});
