// Reads a fingerprint machine export (CSV). Pure: no database, so it is fully testable.
// Machines name their columns differently (ZKTeco: "AC-No.", "No.", "Time"; others: "User ID", "Date", "Time"),
// so columns are found by name. Each row is one fingerprint scan.

export type Scan = { machineId: string; at: string }; // at = "YYYY-MM-DDTHH:MM" local Kampala time
export type ParseResult = { scans: Scan[]; rowsRead: number; problems: string[] };

const ID_COLS = ["ac-no.", "ac-no", "acno", "user id", "userid", "enroll no", "enrollno", "enrollment no", "emp no", "employee no", "staff no", "staff number", "id", "no.", "no", "badge"];
const DATETIME_COLS = ["datetime", "date/time", "date time", "time", "checktime", "check time", "punch time", "timestamp"];
const DATE_COLS = ["date"];
const TIME_ONLY_COLS = ["time", "clock"];

function splitCsvLine(line: string, sep: string): string[] {
  const out: string[] = [];
  let cur = "", q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') { if (q && line[i + 1] === '"') { cur += '"'; i++; } else q = !q; }
    else if (c === sep && !q) { out.push(cur); cur = ""; }
    else cur += c;
  }
  out.push(cur);
  return out.map((s) => s.trim());
}

const pad = (n: number | string) => String(n).padStart(2, "0");

/** Accepts 2026-12-07, 2026/12/07, 07/12/2026 (day first, as in Uganda) and 7-12-2026. */
export function parseDate(s: string): string | null {
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (m) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (m) return `${m[3]}-${pad(m[2])}-${pad(m[1])}`;
  return null;
}

/** Accepts 07:52, 7:52:10, 7:52 AM, 4:05 PM. */
export function parseTime(s: string): string | null {
  const m = s.trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(am|pm)?$/i);
  if (!m) return null;
  let h = Number(m[1]);
  const ap = m[3]?.toLowerCase();
  if (ap === "pm" && h < 12) h += 12;
  if (ap === "am" && h === 12) h = 0;
  if (h > 23 || Number(m[2]) > 59) return null;
  return `${pad(h)}:${m[2]}`;
}

function parseDateTime(s: string): string | null {
  const [d, ...rest] = s.trim().split(/\s+/);
  const date = parseDate(d ?? "");
  const time = parseTime(rest.join(" "));
  return date && time ? `${date}T${time}` : null;
}

// ZKTeco's USB download (1_attlog.dat) has no headings: person number, date-time, then status codes, tab-separated.
const ATTLOG_ROW = /^\s*(\d+)\t(\d{4}-\d{2}-\d{2}\s+\d{1,2}:\d{2}(?::\d{2})?)(\t|$)/;

function parseAttlog(lines: string[]): ParseResult {
  const scans: Scan[] = [];
  const problems: string[] = [];
  lines.forEach((line, i) => {
    const m = line.match(ATTLOG_ROW);
    const at = m ? parseDateTime(m[2]) : null;
    if (!m || !at) { if (problems.length < 5) problems.push(`Row ${i + 1} could not be read.`); return; }
    scans.push({ machineId: m[1].replace(/^0+(?=\d)/, ""), at });
  });
  return { scans, rowsRead: lines.length, problems };
}

export function parseScans(text: string): ParseResult {
  const lines = text.replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.trim());
  if (lines.length > 0 && ATTLOG_ROW.test(lines[0])) return parseAttlog(lines);
  if (lines.length < 2) return { scans: [], rowsRead: 0, problems: ["The file has no rows."] };
  const sep = (lines[0].match(/\t/g)?.length ?? 0) > (lines[0].match(/,/g)?.length ?? 0) ? "\t" : lines[0].includes(";") && !lines[0].includes(",") ? ";" : ",";
  const head = splitCsvLine(lines[0], sep).map((h) => h.toLowerCase());
  const find = (names: string[]) => names.map((n) => head.indexOf(n)).find((i) => i >= 0) ?? -1;
  const idCol = find(ID_COLS);
  const dateCol = find(DATE_COLS);
  let dtCol = find(DATETIME_COLS);
  let timeCol = -1;
  if (dateCol >= 0) { timeCol = find(TIME_ONLY_COLS); if (timeCol >= 0) dtCol = -1; }
  if (idCol < 0 || (dtCol < 0 && (dateCol < 0 || timeCol < 0))) {
    return { scans: [], rowsRead: 0, problems: ["Could not find the person's number and the time in this file. Export it again as CSV, with headings."] };
  }
  const scans: Scan[] = [];
  const problems: string[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cells = splitCsvLine(lines[i], sep);
    const id = (cells[idCol] ?? "").replace(/^0+(?=\d)/, "");
    const at = dtCol >= 0 ? parseDateTime(cells[dtCol] ?? "") : (() => {
      const d = parseDate(cells[dateCol] ?? ""), t = parseTime(cells[timeCol] ?? "");
      return d && t ? `${d}T${t}` : null;
    })();
    if (!id || !at) { if (problems.length < 5) problems.push(`Row ${i + 1} could not be read.`); continue; }
    scans.push({ machineId: id, at });
  }
  return { scans, rowsRead: lines.length - 1, problems };
}

/** One day per person: the first scan is the sign-in, the last (if later) the sign-out. */
export function firstAndLast(scans: Scan[]): Map<string, { machineId: string; day: string; first: string; last: string | null }> {
  const m = new Map<string, { machineId: string; day: string; first: string; last: string | null }>();
  for (const s of scans) {
    const day = s.at.slice(0, 10), key = `${s.machineId}|${day}`;
    const cur = m.get(key);
    if (!cur) m.set(key, { machineId: s.machineId, day, first: s.at, last: null });
    else {
      const all = [cur.first, cur.last, s.at].filter(Boolean) as string[];
      all.sort();
      cur.first = all[0];
      cur.last = all[all.length - 1] !== all[0] ? all[all.length - 1] : null;
    }
  }
  return m;
}
