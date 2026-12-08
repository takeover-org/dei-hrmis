import "server-only";
import { db } from "@/lib/db";
import { addDays, dateOf, todayYmd, yearOf, ymdOf } from "@/lib/dates";
import { register, summarise, lastImport } from "@/lib/attendance/service";
import { REQUIRED_DOCUMENTS } from "@/lib/staff/files";
import { annualEntitlementForYear, daysLeft } from "@/lib/leave/rules";

export type Alert = { tone: "plain" | "warn" | "bad"; icon: "approve" | "calendar" | "alert" | "users"; title: string; sub: string; href: string };

/** Everything the HR home and the Permanent Secretary's overview show, for today. */
export async function officeOverview() {
  const today = todayYmd();
  const year = yearOf(today);
  const rows = await register(today);
  const sum = summarise(rows);

  const [staff, leaveWaiting, outWaiting, ents, reqs, adjs, docs, imp] = await Promise.all([
    db.staff.findMany({ where: { status: "SERVING" }, include: { department: true } }),
    db.leaveRequest.count({ where: { status: "RECOMMENDED" } }),
    db.outOfOfficeRequest.count({ where: { status: "SUBMITTED" } }),
    db.annualEntitlement.findMany(),
    db.leaveRequest.findMany({ where: { typeCode: "ANNUAL", firstDay: { gte: dateOf(`${year}-01-01`), lte: dateOf(`${year}-12-31`) } } }),
    db.leaveAdjustment.findMany({ where: { typeCode: "ANNUAL", year } }),
    db.staffDocument.findMany({ where: { archivedAt: null }, select: { staffId: true, category: true } }),
    lastImport(),
  ]);

  // contracts ending in the next 60 days
  const in60 = dateOf(addDays(today, 60));
  const ending = staff
    .filter((s) => s.contractEndsOn && s.contractEndsOn >= dateOf(today) && s.contractEndsOn <= in60)
    .sort((a, b) => a.contractEndsOn!.getTime() - b.contractEndsOn!.getTime());

  // annual leave still unused this year
  const entBy = new Map(ents.map((e) => [e.salaryScale, e.days]));
  const unused = staff.filter((s) => {
    const ent = annualEntitlementForYear(entBy.get(s.salaryScale) ?? 0, year, ymdOf(s.dateJoined));
    const uses = reqs.filter((r) => r.staffId === s.id).map((r) => ({ typeCode: "ANNUAL", year, workingDays: r.workingDays, status: r.status }));
    return daysLeft({ entitlement: ent, typeCode: "ANNUAL", year, uses, adjustments: adjs.filter((a) => a.staffId === s.id) }) > 0;
  });

  // files missing a required document
  const have = new Map<string, Set<string>>();
  for (const d of docs) (have.get(d.staffId) ?? have.set(d.staffId, new Set()).get(d.staffId)!).add(d.category);
  const missing = staff.filter((s) => REQUIRED_DOCUMENTS.some((c) => !have.get(s.id)?.has(c)));

  const alerts: Alert[] = [];
  if (leaveWaiting) alerts.push({ tone: "plain", icon: "approve", title: `${leaveWaiting} leave ${leaveWaiting === 1 ? "request" : "requests"} to approve`, sub: "Recommended by Heads of Unit", href: "/approvals" });
  if (ending.length) alerts.push({ tone: "warn", icon: "users", title: `${ending.length} ${ending.length === 1 ? "contract ends" : "contracts end"} within 60 days`, sub: ending.slice(0, 2).map((s) => `${s.firstName} ${s.lastName} on ${fmtDayMonth(s.contractEndsOn!)}`).join(" · ") + (ending.length > 2 ? ` and ${ending.length - 2} more` : ""), href: "/staff?filter=contract" });
  const md = today.slice(5);
  if (md >= "11-01" && md <= "12-15" && unused.length) alerts.push({ tone: "warn", icon: "calendar", title: `${unused.length} staff still have annual leave left`, sub: "Carry-forward requests close on 15 December", href: "/staff" });
  if (missing.length) alerts.push({ tone: "bad", icon: "alert", title: `${missing.length} staff ${missing.length === 1 ? "file is" : "files are"} missing a document`, sub: REQUIRED_DOCUMENTS.join(", "), href: "/staff?filter=missing" });
  if (outWaiting) alerts.push({ tone: "plain", icon: "approve", title: `${outWaiting} out-of-office ${outWaiting === 1 ? "request is" : "requests are"} waiting`, sub: "With Heads of Unit", href: "/approvals" });

  const departments = [...new Set(staff.map((s) => s.department.name))].sort().map((name) => {
    const r = rows.filter((x) => x.department === name);
    const s = summarise(r);
    return { name, staff: r.length, in: s.in, away: s.leave + s.duty, missing: s.missing };
  });

  const away = rows.filter((r) => r.state.kind === "leave" || r.state.kind === "duty" || r.state.kind === "permission");

  // birthdays in the next 7 days
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i));
  const birthdays = staff
    .filter((s) => s.dateOfBirth)
    .map((s) => ({ s, day: week.find((d) => d.slice(5) === ymdOf(s.dateOfBirth!).slice(5)) }))
    .filter((x) => x.day)
    .map((x) => ({ name: `${x.s.firstName} ${x.s.lastName}`, day: x.day! }));

  return {
    today, sum, alerts, departments, away, birthdays, lastImport: imp,
    glance: {
      women: staff.filter((s) => s.gender === "FEMALE").length,
      men: staff.filter((s) => s.gender === "MALE").length,
      permanent: staff.filter((s) => s.terms === "PERMANENT").length,
      contract: staff.filter((s) => s.terms !== "PERMANENT").length,
    },
  };
}

function fmtDayMonth(d: Date) {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "numeric", month: "short" }).format(d);
}

export { REQUIRED_DOCUMENTS };
