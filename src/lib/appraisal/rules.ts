// Appraisal rules that need no database: the financial year, the score words and the overall score.
// The Uganda Public Service appraises once a year over the financial year, 1 July to 30 June.
import type { Ymd } from "@/lib/dates";

/** The financial year a date falls in, named by the year it starts: 2026 = 2026/27. */
export function fyOf(day: Ymd): number {
  const [y, m] = day.split("-").map(Number);
  return m >= 7 ? y : y - 1;
}

export const fyLabel = (fy: number) => `${fy}/${String((fy + 1) % 100).padStart(2, "0")}`;

// TODO(client): confirm the words and scale against the Public Service appraisal form DEI uses (SCREENS.md, Q12).
export const SCORE_WORDS: Record<number, string> = { 5: "Outstanding", 4: "Very good", 3: "Good", 2: "Fair", 1: "Poor" };
export const SCORES = [5, 4, 3, 2, 1] as const;
export const MAX_TARGETS = 8;

/** The overall score: the average of the appraiser's scores, in tenths (34 = 3.4), so no floating point is stored or compared. */
export function overallTenths(scores: (number | null)[]): number | null {
  const s = scores.filter((x): x is number => typeof x === "number");
  if (!s.length) return null;
  return Math.round((s.reduce((a, b) => a + b, 0) * 10) / s.length);
}

export const showTenths = (t: number) => `${Math.floor(t / 10)}.${t % 10}`;

/** The word for an overall score: rounded to the nearest whole score. */
export const overallWord = (t: number) => SCORE_WORDS[Math.min(5, Math.max(1, Math.round(t / 10)))];

export const STATUS_WORDS = {
  PLANNING: "Writing targets",
  TARGETS_SENT: "Targets with appraiser",
  TARGETS_AGREED: "Targets agreed",
  SELF_DONE: "Waiting for scores",
  RATED: "Scored, with HR",
  FILED: "Filed",
} as const;
