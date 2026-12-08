/* Reference data the portal needs on any server: the Directorate's departments and units, leave types (Uganda Public
   Service Standing Orders 2021), annual leave by salary scale, public holidays and default settings.
   Used by the sample seed (development) and by prisma/setup.ts (a real server). No people here. */
import type { Gender } from "../src/generated/prisma/enums";
import type { Ymd } from "../src/lib/dates";

const F = "FEMALE" as Gender, M = "MALE" as Gender;

export const DEPARTMENTS = ["Ethics", "Religious Affairs", "Finance and Administration", "Communication", "Pornography Control Committee"];
export const FA_UNITS = ["Office of the Permanent Secretary", "Human Resource", "Accounts", "Audit", "Transport", "Records and Support"];


// Uganda public holidays with fixed dates, plus Easter. Eid dates are announced each year: HR adds them.
export const HOLIDAYS: [Ymd, string][] = [];
for (const y of [2026, 2027]) {
  for (const [md, name] of [
    ["01-01", "New Year's Day"], ["01-26", "Liberation Day"], ["02-16", "Archbishop Janani Luwum Day"],
    ["03-08", "International Women's Day"], ["05-01", "Labour Day"], ["06-03", "Martyrs' Day"],
    ["06-09", "National Heroes' Day"], ["10-09", "Independence Day"], ["12-25", "Christmas Day"], ["12-26", "Boxing Day"],
  ] as const) HOLIDAYS.push([`${y}-${md}`, name]);
}
HOLIDAYS.push(["2026-04-03", "Good Friday"], ["2026-04-06", "Easter Monday"], ["2027-03-26", "Good Friday"], ["2027-03-29", "Easter Monday"]);

export const LEAVE_TYPES = [
  { code: "ANNUAL", name: "Annual", hint: "By salary scale", sortOrder: 1 },
  { code: "SICK", name: "Sick", hint: "Medical form after 2 days", daysPerYear: 90, needsDocumentAfterDays: 2, sortOrder: 2 },
  { code: "SPECIAL", name: "Special", hint: "Up to 10 days a year", daysPerYear: 10, sortOrder: 3 },
  { code: "MATERNITY", name: "Maternity", hint: "60 working days", daysPerEvent: 60, gender: F, sortOrder: 4 },
  { code: "PATERNITY", name: "Paternity", hint: "7 working days", daysPerEvent: 7, gender: M, sortOrder: 5 },
  { code: "STUDY", name: "Study", hint: "Needs approval first", sortOrder: 6 },
  { code: "WITHOUT_PAY", name: "Without pay", hint: "Needs a reason", sortOrder: 7 },
];
export const ENTITLEMENT: Record<string, number> = { U1: 36, U2: 36, U3: 30, U4: 30, U5: 30, U6: 30, U7: 30, U8: 24 };


export const SETTINGS = [
  { key: "office.opensAt", value: "08:00" },
  { key: "office.closesAt", value: "17:00" },
  { key: "leave.headOfUnitRecommends", value: true },
];
