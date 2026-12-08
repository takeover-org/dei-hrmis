// Calendar dates are handled as plain "YYYY-MM-DD" strings (Africa/Kampala business days).
// The database stores them as DATE columns; Prisma returns those as UTC-midnight Date objects.

export type Ymd = string;
const TZ = "Africa/Kampala";

export function isYmd(s: string): s is Ymd {
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s + "T00:00:00Z"));
}

/** Today's date in Kampala. */
export function todayYmd(now: Date = new Date()): Ymd {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** A DATE column value (UTC midnight) back to YYYY-MM-DD. */
export function ymdOf(d: Date): Ymd {
  return d.toISOString().slice(0, 10);
}

/** YYYY-MM-DD to the UTC-midnight Date Prisma expects for a DATE column. */
export function dateOf(ymd: Ymd): Date {
  return new Date(ymd + "T00:00:00Z");
}

export function addDays(ymd: Ymd, n: number): Ymd {
  const d = dateOf(ymd);
  d.setUTCDate(d.getUTCDate() + n);
  return ymdOf(d);
}

/** 0 = Sunday … 6 = Saturday */
export function weekday(ymd: Ymd): number {
  return dateOf(ymd).getUTCDay();
}

export function yearOf(ymd: Ymd): number {
  return Number(ymd.slice(0, 4));
}

const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...opts });
const fShort = fmt({ weekday: "short", day: "numeric", month: "short" });
const fDayMonth = fmt({ day: "numeric", month: "short" });
const fLong = fmt({ weekday: "long", day: "numeric", month: "long" });
const fFull = fmt({ day: "numeric", month: "short", year: "numeric" });

/** "Mon 14 Dec" */
export const showShort = (ymd: Ymd) => fShort.format(dateOf(ymd));
/** "14 Dec" */
export const showDayMonth = (ymd: Ymd) => fDayMonth.format(dateOf(ymd));
/** "Monday 7 December" */
export const showLong = (ymd: Ymd) => fLong.format(dateOf(ymd));
/** "26 Oct 2026" */
export const showFull = (ymd: Ymd) => fFull.format(dateOf(ymd));

/** "14 to 18 Dec", or "28 Dec to 4 Jan" when months differ. */
export function showRange(a: Ymd, b: Ymd): string {
  if (a === b) return showDayMonth(a);
  if (a.slice(0, 7) === b.slice(0, 7)) return `${Number(a.slice(8))} to ${showDayMonth(b)}`;
  return `${showDayMonth(a)} to ${showDayMonth(b)}`;
}

/** 24-hour time in Kampala for an instant: "7:52" */
export function showTime(d: Date): string {
  const s = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "numeric", minute: "2-digit", hourCycle: "h23" }).format(d);
  return s.replace(/^0(\d)/, "$1");
}

/** "Good morning" / "Good afternoon" / "Good evening" in Kampala. */
export function greeting(now: Date = new Date()): string {
  const h = Number(new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "numeric", hourCycle: "h23" }).format(now));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}
