import { describe, expect, it } from "vitest";
import { firstAndLast, parseDate, parseScans, parseTime } from "./parse";

describe("dates and times from the machine", () => {
  it("reads day-first dates as used in Uganda", () => {
    expect(parseDate("07/12/2026")).toBe("2026-12-07");
    expect(parseDate("2026-12-07")).toBe("2026-12-07");
    expect(parseDate("7-12-2026")).toBe("2026-12-07");
  });
  it("reads 24-hour and AM/PM times", () => {
    expect(parseTime("07:52:10")).toBe("07:52");
    expect(parseTime("4:05 PM")).toBe("16:05");
    expect(parseTime("12:10 am")).toBe("00:10");
    expect(parseTime("25:00")).toBeNull();
  });
});

describe("export files", () => {
  it("reads a ZKTeco-style export with one date-time column", () => {
    const csv = "AC-No.,Name,Time,State\n116,Grace,07/12/2026 07:52:10,C/In\n116,Grace,07/12/2026 17:04:00,C/Out\n0117,Peter,07/12/2026 08:24,C/In\n";
    const r = parseScans(csv);
    expect(r.rowsRead).toBe(3);
    expect(r.scans).toEqual([
      { machineId: "116", at: "2026-12-07T07:52" },
      { machineId: "116", at: "2026-12-07T17:04" },
      { machineId: "117", at: "2026-12-07T08:24" },
    ]);
  });
  it("reads the attlog.dat file a ZKTeco machine (BioPro SA40) saves to a USB flash drive", () => {
    const dat = "       116\t2026-12-07 07:52:10\t1\t0\t1\t0\n       116\t2026-12-07 17:04:33\t1\t1\t1\t0\n      0117\t2026-12-07 08:24:00\t1\t0\t1\t0\n";
    const r = parseScans(dat);
    expect(r.rowsRead).toBe(3);
    expect(r.problems).toEqual([]);
    expect(r.scans).toEqual([
      { machineId: "116", at: "2026-12-07T07:52" },
      { machineId: "116", at: "2026-12-07T17:04" },
      { machineId: "117", at: "2026-12-07T08:24" },
    ]);
    expect(parseScans("   116\t2026-12-07 07:52:10\t1\t0\t1\t0").scans).toHaveLength(1);
  });
  it("reads separate date and time columns", () => {
    const r = parseScans("User ID,Date,Time\n116,2026-12-07,7:52 AM\n");
    expect(r.scans).toEqual([{ machineId: "116", at: "2026-12-07T07:52" }]);
  });
  it("says so when it cannot find the columns", () => {
    expect(parseScans("Foo,Bar\n1,2\n").problems[0]).toMatch(/Could not find/);
  });
  it("keeps the first scan as sign-in and the last as sign-out", () => {
    const days = firstAndLast([
      { machineId: "116", at: "2026-12-07T12:30" },
      { machineId: "116", at: "2026-12-07T07:52" },
      { machineId: "116", at: "2026-12-07T17:04" },
      { machineId: "117", at: "2026-12-07T08:24" },
    ]);
    expect(days.get("116|2026-12-07")).toEqual({ machineId: "116", day: "2026-12-07", first: "2026-12-07T07:52", last: "2026-12-07T17:04" });
    expect(days.get("117|2026-12-07")?.last).toBeNull();
  });
});
