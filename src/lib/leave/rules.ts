// Pure leave rules. No database access here, so every rule can be tested directly.
// Source: Uganda Public Service Standing Orders 2021, section C (see design/screens/SCREENS.md).
import { addDays, weekday, yearOf, type Ymd } from "@/lib/dates";

export const isWeekend = (d: Ymd) => weekday(d) === 0 || weekday(d) === 6;

/** Working days from firstDay to lastDay inclusive, skipping weekends and public holidays. */
export function countWorkingDays(firstDay: Ymd, lastDay: Ymd, holidays: ReadonlySet<Ymd>): number {
  if (lastDay < firstDay) return 0;
  let n = 0;
  for (let d = firstDay; d <= lastDay; d = addDays(d, 1)) {
    if (!isWeekend(d) && !holidays.has(d)) n++;
  }
  return n;
}

/** The first working day after lastDay: the day the person is back at work. */
export function returnDayAfter(lastDay: Ymd, holidays: ReadonlySet<Ymd>): Ymd {
  let d = addDays(lastDay, 1);
  while (isWeekend(d) || holidays.has(d)) d = addDays(d, 1);
  return d;
}

/** The last day off, given the day the person comes back (the form asks "Back at work"). */
export function lastDayBefore(returnDay: Ymd, holidays: ReadonlySet<Ymd>): Ymd {
  let d = addDays(returnDay, -1);
  while (isWeekend(d) || holidays.has(d)) d = addDays(d, -1);
  return d;
}

/**
 * Annual leave for a year (C-b 7, 8): the full entitlement for anyone in post on 1 January;
 * someone who joins during the year gets completed months × entitlement ÷ 12, rounded down.
 */
export function annualEntitlementForYear(fullDays: number, year: number, dateJoined: Ymd): number {
  if (yearOf(dateJoined) < year) return fullDays;
  if (yearOf(dateJoined) > year) return 0;
  const month = Number(dateJoined.slice(5, 7)); // 1..12
  const day = Number(dateJoined.slice(8, 10));
  const completedMonths = 12 - month + (day === 1 ? 1 : 0);
  return Math.floor((completedMonths * fullDays) / 12);
}

export type LeaveUse = { typeCode: string; year: number; workingDays: number; status: string };
export type Adjustment = { typeCode: string; year: number; days: number };

/** Days counted against a balance: approved, plus anything still waiting (so nobody can over-book). */
export const COUNTS_AGAINST_BALANCE = new Set(["SUBMITTED", "RECOMMENDED", "APPROVED"]);

export function daysLeft(opts: {
  entitlement: number;
  typeCode: string;
  year: number;
  uses: LeaveUse[];
  adjustments: Adjustment[];
}): number {
  const used = opts.uses
    .filter((u) => u.typeCode === opts.typeCode && u.year === opts.year && COUNTS_AGAINST_BALANCE.has(u.status))
    .reduce((s, u) => s + u.workingDays, 0);
  const adjusted = opts.adjustments
    .filter((a) => a.typeCode === opts.typeCode && a.year === opts.year)
    .reduce((s, a) => s + a.days, 0);
  return opts.entitlement + adjusted - used;
}

/** Two date ranges overlap (inclusive). */
export const overlaps = (a1: Ymd, a2: Ymd, b1: Ymd, b2: Ymd) => a1 <= b2 && b1 <= a2;
