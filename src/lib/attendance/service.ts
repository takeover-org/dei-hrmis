import "server-only";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import type { CurrentUser } from "@/lib/auth/dal";
import { addDays, dateOf, showTime, type Ymd } from "@/lib/dates";
import { isWeekend } from "@/lib/leave/rules";
import { holidaySet } from "@/lib/leave/service";
import { firstAndLast, parseScans } from "./parse";

/** Kampala is UTC+3 all year (no daylight saving). */
export const kampalaInstant = (localYmdHm: string) => new Date(`${localYmdHm}:00+03:00`);

async function opensAt(): Promise<string> {
  const s = await db.setting.findUnique({ where: { key: "office.opensAt" } });
  return typeof s?.value === "string" ? s.value : "08:00";
}

export async function importScans(user: CurrentUser, fileName: string, text: string) {
  const parsed = parseScans(text);
  if (!parsed.scans.length) return { ok: false as const, problems: parsed.problems };

  const staff = await db.staff.findMany({ where: { status: "SERVING" }, select: { id: true, staffNo: true, machineUserId: true } });
  const byMachine = new Map<string, string>();
  for (const s of staff) {
    const digits = s.staffNo.replace(/\D/g, "").replace(/^0+/, "");
    if (digits) byMachine.set(digits, s.id); // fallback: 116 -> DEI/0116
  }
  for (const s of staff) if (s.machineUserId) byMachine.set(s.machineUserId.replace(/^0+(?=\d)/, ""), s.id); // explicit number wins

  const days = [...firstAndLast(parsed.scans).values()];
  const unmatched = [...new Set(days.filter((d) => !byMachine.has(d.machineId)).map((d) => d.machineId))];
  const matched = days.filter((d) => byMachine.has(d.machineId));

  const imp = await db.$transaction(async (tx) => {
    const imp = await tx.attendanceImport.create({
      data: { fileName: fileName.slice(0, 200), rowsRead: parsed.rowsRead, rowsMatched: matched.length, unmatched, byUserId: user.userId },
    });
    for (const d of matched) {
      const staffId = byMachine.get(d.machineId)!;
      const existing = await tx.attendanceRecord.findUnique({ where: { staffId_day: { staffId, day: dateOf(d.day) } } });
      if (existing?.source === "CORRECTION" && existing.firstIn) continue; // a manual correction with a time is never overwritten
      const firstIn = kampalaInstant(d.first);
      const lastOut = d.last ? kampalaInstant(d.last) : null;
      // re-importing the same day keeps the earliest sign-in and the latest sign-out
      const mergedIn = existing?.firstIn && existing.firstIn < firstIn ? existing.firstIn : firstIn;
      const mergedOut = [existing?.lastOut, lastOut].filter(Boolean).sort((a, b) => b!.getTime() - a!.getTime())[0] ?? null;
      await tx.attendanceRecord.upsert({
        where: { staffId_day: { staffId, day: dateOf(d.day) } },
        create: { staffId, day: dateOf(d.day), firstIn, lastOut, source: "FINGERPRINT", importId: imp.id },
        update: { firstIn: mergedIn, lastOut: mergedOut && mergedOut > mergedIn ? mergedOut : null, importId: imp.id },
      });
    }
    await audit(tx, { actorUserId: user.userId, action: "attendance.import", entity: "AttendanceImport", entityId: imp.id, detail: { rows: parsed.rowsRead, days: matched.length, unmatched } });
    return imp;
  });
  return { ok: true as const, importId: imp.id, rowsRead: parsed.rowsRead, daysMatched: matched.length, unmatched, problems: parsed.problems };
}

export type DayState =
  | { kind: "ontime" | "late"; firstIn: string; lastOut: string | null; lateMinutes: number }
  | { kind: "leave"; label: string }
  | { kind: "duty"; label: string }
  | { kind: "permission"; label: string; firstIn: string | null }
  | { kind: "missing" }
  | { kind: "off" };

export type RegisterRow = {
  staffId: string; name: string; initials: string; department: string; departmentId: string; supervisorId: string | null;
  state: DayState; confirmed: boolean;
};

/** The register for one day: everyone serving, with what the machine and the approved requests say. */
export async function register(day: Ymd, opts: { departmentId?: string; supervisedBy?: string } = {}): Promise<RegisterRow[]> {
  const d = dateOf(day);
  const [staff, records, leave, outs, holidays, opens] = await Promise.all([
    db.staff.findMany({
      where: { status: "SERVING", ...(opts.departmentId ? { departmentId: opts.departmentId } : {}), ...(opts.supervisedBy ? { supervisorId: opts.supervisedBy } : {}) },
      include: { department: true }, orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
    }),
    db.attendanceRecord.findMany({ where: { day: d } }),
    db.leaveRequest.findMany({ where: { status: "APPROVED", firstDay: { lte: d }, lastDay: { gte: d } }, include: { type: true } }),
    db.outOfOfficeRequest.findMany({ where: { status: "APPROVED", day: { lte: d }, lastDay: { gte: d } } }),
    holidaySet(),
    opensAt(),
  ]);
  const workday = !isWeekend(day) && !holidays.has(day);
  const rec = new Map(records.map((r) => [r.staffId, r]));
  const onLeave = new Map(leave.map((l) => [l.staffId, l]));
  const out = new Map(outs.map((o) => [o.staffId, o]));
  return staff.map((s) => {
    const r = rec.get(s.id), l = onLeave.get(s.id), o = out.get(s.id);
    let state: DayState;
    if (l) state = { kind: "leave", label: `${l.type.name} leave` };
    else if (o?.kind === "FIELD_DUTY") state = { kind: "duty", label: `Field duty, ${o.place}` };
    else if (r?.firstIn) {
      const t = showTime(r.firstIn).padStart(5, "0");
      const late = t > opens ? (Number(t.slice(0, 2)) * 60 + Number(t.slice(3))) - (Number(opens.slice(0, 2)) * 60 + Number(opens.slice(3))) : 0;
      state = o ? { kind: "permission", label: `Permission ${o.leaveAt} to ${o.backAt}`, firstIn: showTime(r.firstIn) }
        : { kind: late > 0 ? "late" : "ontime", firstIn: showTime(r.firstIn), lastOut: r.lastOut ? showTime(r.lastOut) : null, lateMinutes: late };
    } else if (o) state = { kind: "permission", label: `Permission ${o.leaveAt} to ${o.backAt}`, firstIn: null };
    else state = workday ? { kind: "missing" } : { kind: "off" };
    return {
      staffId: s.id, name: `${s.firstName} ${s.lastName}`, initials: `${s.firstName[0]}${s.lastName[0]}`,
      department: s.department.name, departmentId: s.departmentId, supervisorId: s.supervisorId, state, confirmed: !!r?.confirmedAt,
    };
  });
}

/** The plain words for a day's state, used on screen and in the report. */
export function stateWord(st: DayState): string {
  switch (st.kind) {
    case "ontime": return "On time";
    case "late": return `Late, ${st.lateMinutes} min`;
    case "missing": return "Not signed in";
    case "off": return "Not a working day";
    default: return st.label;
  }
}

export function summarise(rows: RegisterRow[]) {
  const c = { total: rows.length, in: 0, late: 0, leave: 0, duty: 0, missing: 0 };
  for (const r of rows) {
    if (r.state.kind === "ontime" || r.state.kind === "late" || (r.state.kind === "permission" && r.state.firstIn)) c.in++;
    if (r.state.kind === "late") c.late++;
    if (r.state.kind === "leave") c.leave++;
    if (r.state.kind === "duty") c.duty++;
    if (r.state.kind === "missing") c.missing++;
  }
  return c;
}

/** A Head of Unit confirms the day's register for the people they supervise. */
export async function confirmDay(user: CurrentUser, day: Ymd) {
  const team = await db.staff.findMany({ where: { supervisorId: user.staffId, status: "SERVING" }, select: { id: true } });
  if (!team.length) throw new Error("No one reports to you.");
  const now = new Date();
  await db.$transaction(async (tx) => {
    for (const t of team) {
      await tx.attendanceRecord.upsert({
        where: { staffId_day: { staffId: t.id, day: dateOf(day) } },
        create: { staffId: t.id, day: dateOf(day), source: "CORRECTION", confirmedById: user.userId, confirmedAt: now },
        update: { confirmedById: user.userId, confirmedAt: now },
      });
    }
    await audit(tx, { actorUserId: user.userId, action: "attendance.confirm", entity: "AttendanceRecord", detail: { day, people: team.length } });
  });
}

/** Monthly report rows: one line per person per working day. */
export async function monthRows(month: string) {
  const first = `${month}-01`;
  const rows: string[][] = [["Date", "Staff number", "Name", "Department", "Signed in", "Signed out", "Status"]];
  const staffNos = new Map((await db.staff.findMany({ select: { id: true, staffNo: true } })).map((s) => [s.id, s.staffNo]));
  for (let d = first; d.slice(0, 7) === month; d = addDays(d, 1)) {
    if (isWeekend(d)) continue;
    for (const r of await register(d)) {
      if (r.state.kind === "off") continue;
      const st = r.state;
      const status = stateWord(st);
      const inT = "firstIn" in st && st.firstIn ? st.firstIn : "";
      const outT = "lastOut" in st && st.lastOut ? st.lastOut : "";
      rows.push([d, staffNos.get(r.staffId) ?? "", r.name, r.department, inT, outT, status]);
    }
  }
  return rows;
}

export const toCsv = (rows: string[][]) => rows.map((r) => r.map((c) => (/[",\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(",")).join("\r\n");

export async function lastImport() {
  const i = await db.attendanceImport.findFirst({ orderBy: { createdAt: "desc" } });
  return i ? { at: i.createdAt, fileName: i.fileName } : null;
}

