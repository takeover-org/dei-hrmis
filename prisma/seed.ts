/* Sample data for development and demos. Every person here is made up.
   Phone numbers use the fictional block +256 700 000 xxx. Refuses a non-local database unless its name is typed as confirmation. */
import { PrismaPg } from "@prisma/adapter-pg";
import { randomUUID } from "node:crypto";
import { hash } from "@node-rs/argon2";
import { PrismaClient } from "../src/generated/prisma/client";
import type { Gender, Role, Terms } from "../src/generated/prisma/enums";
import { addDays, dateOf, todayYmd, weekday, yearOf, type Ymd } from "../src/lib/dates";
import { countWorkingDays, lastDayBefore } from "../src/lib/leave/rules";
import { seal } from "../src/lib/auth/seal";
import { writeStored } from "../src/lib/storage/store";
import { DEPARTMENTS, ENTITLEMENT, FA_UNITS, HOLIDAYS, LEAVE_TYPES, SETTINGS } from "./reference";

const url = process.env.DATABASE_URL ?? "";
// This wipes and refills every table. An online demo database is allowed only when its exact name is typed
// as confirmation (SEED_DEMO=<database name>), so a real database is never wiped by accident.
const isLocal = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
const dbName = url.match(/\/([^/?]+)(\?|$)/)?.[1] ?? "";
const isDemo = !!dbName && process.env.SEED_DEMO === dbName;
if (!isLocal && !isDemo) {
  console.error(`Seed refused: this is not a local database. It wipes every table, so to fill an online demo database, confirm its name: SEED_DEMO=${dbName || "<database name>"}`);
  process.exit(1);
}
// generous waits: an online demo database may be asleep (Neon free plan) and far away
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }), transactionOptions: { maxWait: 30_000, timeout: 120_000 } });

export const SAMPLE_PASSWORD = "Sample-Pass-2026"; // development only; every sample account must change it
// Development only: the two-step key for the sample HR, Permanent Secretary and administrator accounts, so a demo
// phone (or the browser tests) can make their codes. Robert Kizza (HR) is left without it, to show the set-up screen.
export const SAMPLE_TWO_STEP_KEY = "DEISAMPLEKEYFORTHEPITCHDEMOONLY2";

type P = { first: string; last: string; g: Gender; title: string; scale: string; dept: string; unit?: string; roles?: Role[]; terms?: Terms; head?: boolean; ps?: boolean };
const F = "FEMALE" as Gender, M = "MALE" as Gender;
const people: P[] = [
  // Finance and Administration (24, including the Permanent Secretary's office)
  { first: "Charles", last: "Opio", g: M, title: "Permanent Secretary", scale: "U1", dept: DEPARTMENTS[2], unit: FA_UNITS[0], roles: ["EXECUTIVE"], ps: true },
  { first: "Harriet", last: "Nabirye", g: F, title: "Personal Secretary", scale: "U5", dept: DEPARTMENTS[2], unit: FA_UNITS[0] },
  { first: "Henry", last: "Wasswa", g: M, title: "Under Secretary", scale: "U1", dept: DEPARTMENTS[2], roles: ["HEAD_OF_UNIT"], head: true },
  { first: "Agnes", last: "Nansubuga", g: F, title: "Human Resource Officer", scale: "U4", dept: DEPARTMENTS[2], unit: FA_UNITS[1], roles: ["HR"] },
  { first: "Robert", last: "Kizza", g: M, title: "Senior Human Resource Officer", scale: "U3", dept: DEPARTMENTS[2], unit: FA_UNITS[1], roles: ["HR"] },
  { first: "Brian", last: "Mugisha", g: M, title: "Driver", scale: "U8", dept: DEPARTMENTS[2], unit: FA_UNITS[4] },
  { first: "Daniel", last: "Odongo", g: M, title: "Driver", scale: "U8", dept: DEPARTMENTS[2], unit: FA_UNITS[4] },
  { first: "Isaac", last: "Tumwine", g: M, title: "Driver", scale: "U8", dept: DEPARTMENTS[2], unit: FA_UNITS[4] },
  { first: "Paul", last: "Ochieng", g: M, title: "Driver", scale: "U8", dept: DEPARTMENTS[2], unit: FA_UNITS[4] },
  { first: "Fred", last: "Lubega", g: M, title: "Driver", scale: "U8", dept: DEPARTMENTS[2], unit: FA_UNITS[4] },
  { first: "Simon", last: "Ekwaru", g: M, title: "Driver", scale: "U8", dept: DEPARTMENTS[2], unit: FA_UNITS[4], terms: "CONTRACT" },
  { first: "Ruth", last: "Akello", g: F, title: "Office Attendant", scale: "U8", dept: DEPARTMENTS[2], unit: FA_UNITS[5], terms: "CONTRACT" },
  { first: "Annet", last: "Namutebi", g: F, title: "Office Attendant", scale: "U8", dept: DEPARTMENTS[2], unit: FA_UNITS[5] },
  { first: "Joyce", last: "Atuhaire", g: F, title: "Office Attendant", scale: "U8", dept: DEPARTMENTS[2], unit: FA_UNITS[5] },
  { first: "Godfrey", last: "Mukasa", g: M, title: "Office Attendant", scale: "U8", dept: DEPARTMENTS[2], unit: FA_UNITS[5] },
  { first: "Prossy", last: "Nalwanga", g: F, title: "Records Officer", scale: "U5", dept: DEPARTMENTS[2], unit: FA_UNITS[5] },
  { first: "Ivan", last: "Byaruhanga", g: M, title: "Assistant Records Officer", scale: "U6", dept: DEPARTMENTS[2], unit: FA_UNITS[5] },
  { first: "Lydia", last: "Kemigisa", g: F, title: "Principal Accountant", scale: "U2", dept: DEPARTMENTS[2], unit: FA_UNITS[2] },
  { first: "Ronald", last: "Ssekandi", g: M, title: "Accountant", scale: "U4", dept: DEPARTMENTS[2], unit: FA_UNITS[2] },
  { first: "Dorothy", last: "Apio", g: F, title: "Accounts Assistant", scale: "U7", dept: DEPARTMENTS[2], unit: FA_UNITS[2] },
  { first: "Martin", last: "Okot", g: M, title: "Internal Auditor", scale: "U4", dept: DEPARTMENTS[2], unit: FA_UNITS[3] },
  { first: "Stella", last: "Nakimuli", g: F, title: "Procurement Officer", scale: "U4", dept: DEPARTMENTS[2] },
  { first: "Edith", last: "Kansiime", g: F, title: "Stores Assistant", scale: "U7", dept: DEPARTMENTS[2] },
  { first: "Allan", last: "Mwesigwa", g: M, title: "Security Guard", scale: "U8", dept: DEPARTMENTS[2], terms: "CONTRACT" },
  // Ethics (12)
  { first: "Sarah", last: "Atim", g: F, title: "Principal Ethics Officer", scale: "U2", dept: DEPARTMENTS[0], roles: ["HEAD_OF_UNIT"], head: true },
  { first: "Grace", last: "Nakato", g: F, title: "Senior Ethics Officer", scale: "U4", dept: DEPARTMENTS[0] },
  { first: "Peter", last: "Okello", g: M, title: "Ethics Officer", scale: "U5", dept: DEPARTMENTS[0] },
  { first: "Joseph", last: "Kato", g: M, title: "Ethics Officer", scale: "U5", dept: DEPARTMENTS[0] },
  { first: "Winnie", last: "Ayebare", g: F, title: "Senior Ethics Officer", scale: "U4", dept: DEPARTMENTS[0] },
  { first: "Denis", last: "Ouma", g: M, title: "Ethics Officer", scale: "U5", dept: DEPARTMENTS[0] },
  { first: "Florence", last: "Nambi", g: F, title: "Ethics Officer", scale: "U5", dept: DEPARTMENTS[0] },
  { first: "Julius", last: "Kigozi", g: M, title: "Assistant Ethics Officer", scale: "U6", dept: DEPARTMENTS[0] },
  { first: "Betty", last: "Achieng", g: F, title: "Assistant Ethics Officer", scale: "U6", dept: DEPARTMENTS[0], terms: "CONTRACT" },
  { first: "Samuel", last: "Mugabi", g: M, title: "Ethics Officer", scale: "U5", dept: DEPARTMENTS[0] },
  { first: "Rebecca", last: "Nankya", g: F, title: "Assistant Ethics Officer", scale: "U6", dept: DEPARTMENTS[0] },
  { first: "Kenneth", last: "Obbo", g: M, title: "Senior Ethics Officer", scale: "U4", dept: DEPARTMENTS[0] },
  // Religious Affairs (7)
  { first: "John", last: "Baguma", g: M, title: "Principal Religious Affairs Officer", scale: "U2", dept: DEPARTMENTS[1], roles: ["HEAD_OF_UNIT"], head: true },
  { first: "Esther", last: "Namubiru", g: F, title: "Religious Affairs Officer", scale: "U5", dept: DEPARTMENTS[1] },
  { first: "Ali", last: "Kasule", g: M, title: "Religious Affairs Officer", scale: "U5", dept: DEPARTMENTS[1] },
  { first: "Margaret", last: "Auma", g: F, title: "Senior Religious Affairs Officer", scale: "U4", dept: DEPARTMENTS[1] },
  { first: "Hassan", last: "Ssemakula", g: M, title: "Assistant Religious Affairs Officer", scale: "U6", dept: DEPARTMENTS[1] },
  { first: "Josephine", last: "Kyomuhendo", g: F, title: "Religious Affairs Officer", scale: "U5", dept: DEPARTMENTS[1], terms: "CONTRACT" },
  { first: "Patrick", last: "Olweny", g: M, title: "Assistant Religious Affairs Officer", scale: "U6", dept: DEPARTMENTS[1] },
  // Communication (6)
  { first: "Diana", last: "Nakazibwe", g: F, title: "Principal Communication Officer", scale: "U2", dept: DEPARTMENTS[3], roles: ["HEAD_OF_UNIT"], head: true },
  { first: "David", last: "Ssali", g: M, title: "IT Officer", scale: "U4", dept: DEPARTMENTS[3], roles: ["ADMIN"], terms: "CONTRACT" },
  { first: "Rachel", last: "Akullu", g: F, title: "Communication Officer", scale: "U5", dept: DEPARTMENTS[3] },
  { first: "Emmanuel", last: "Tusiime", g: M, title: "Information Officer", scale: "U5", dept: DEPARTMENTS[3] },
  { first: "Sharon", last: "Birungi", g: F, title: "Assistant Information Officer", scale: "U6", dept: DEPARTMENTS[3] },
  { first: "Ben", last: "Wandera", g: M, title: "Photographer", scale: "U7", dept: DEPARTMENTS[3], terms: "CONTRACT" },
  // Pornography Control Committee (9)
  { first: "Alice", last: "Nakabugo", g: F, title: "Executive Director", scale: "U1", dept: DEPARTMENTS[4], roles: ["HEAD_OF_UNIT"], head: true },
  { first: "Alex", last: "Ssemanda", g: M, title: "Senior Programme Officer", scale: "U3", dept: DEPARTMENTS[4] },
  { first: "Caroline", last: "Asiimwe", g: F, title: "Programme Officer", scale: "U4", dept: DEPARTMENTS[4] },
  { first: "Geoffrey", last: "Opolot", g: M, title: "Programme Officer", scale: "U4", dept: DEPARTMENTS[4] },
  { first: "Mary", last: "Nalubega", g: F, title: "Legal Officer", scale: "U4", dept: DEPARTMENTS[4] },
  { first: "Tom", last: "Mutebi", g: M, title: "Monitoring Officer", scale: "U5", dept: DEPARTMENTS[4] },
  { first: "Eva", last: "Nantongo", g: F, title: "Assistant Programme Officer", scale: "U6", dept: DEPARTMENTS[4], terms: "CONTRACT" },
  { first: "Richard", last: "Okwi", g: M, title: "Research Officer", scale: "U5", dept: DEPARTMENTS[4] },
  { first: "Hellen", last: "Amony", g: F, title: "Assistant Programme Officer", scale: "U6", dept: DEPARTMENTS[4] },
];

/** The next Monday on or after a date. */
function nextMonday(d: Ymd): Ymd {
  let x = addDays(d, 1);
  while (weekday(x) !== 1) x = addDays(x, 1);
  return x;
}

async function main() {
  const today = todayYmd();
  const year = yearOf(today);
  const holidaySet = new Set(HOLIDAYS.map((h) => h[0]));

  // wipe sample data (development only)
  await db.$transaction([
    db.auditLog.deleteMany(), db.notification.deleteMany(), db.session.deleteMany(), db.recoveryCode.deleteMany(),
    db.appraisalTarget.deleteMany(), db.appraisal.deleteMany(), db.applicant.deleteMany(), db.vacancy.deleteMany(),
    db.attendanceRecord.deleteMany(), db.attendanceImport.deleteMany(), db.staffDocument.deleteMany(),
    db.outOfOfficeRequest.deleteMany(), db.leaveAdjustment.deleteMany(), db.leaveRequest.deleteMany(),
    db.user.deleteMany(), db.department.updateMany({ data: { headStaffId: null } }),
  ]);
  await db.staff.updateMany({ data: { supervisorId: null } });
  await db.$transaction([db.staff.deleteMany(), db.unit.deleteMany(), db.department.deleteMany(),
    db.leaveType.deleteMany(), db.annualEntitlement.deleteMany(), db.publicHoliday.deleteMany(), db.setting.deleteMany()]);

  await db.leaveType.createMany({ data: LEAVE_TYPES });
  await db.annualEntitlement.createMany({ data: Object.entries(ENTITLEMENT).map(([salaryScale, days]) => ({ salaryScale, days })) });
  await db.publicHoliday.createMany({ data: HOLIDAYS.map(([d, name]) => ({ date: dateOf(d), name })) });
  await db.setting.createMany({ data: SETTINGS });

  const deptId: Record<string, string> = {};
  for (const name of DEPARTMENTS) deptId[name] = (await db.department.create({ data: { name } })).id;
  const unitId: Record<string, string> = {};
  for (const name of FA_UNITS) unitId[name] = (await db.unit.create({ data: { name, departmentId: deptId[DEPARTMENTS[2]] } })).id;

  const passwordHash = await hash(SAMPLE_PASSWORD);
  const ids: Record<string, string> = {};
  let n = 90;
  for (const p of people) {
    n += 1;
    const joined = `${2008 + (n % 16)}-${String((n % 12) + 1).padStart(2, "0")}-${String((n % 27) + 1).padStart(2, "0")}`;
    const s = await db.staff.create({
      data: {
        staffNo: `DEI/${String(n).padStart(4, "0")}`,
        firstName: p.first, lastName: p.last, gender: p.g, jobTitle: p.title, salaryScale: p.scale,
        terms: p.terms ?? "PERMANENT",
        dateJoined: dateOf(joined),
        confirmedOn: p.terms === "CONTRACT" ? null : dateOf(addDays(joined, 365)),
        contractEndsOn: p.terms === "CONTRACT" ? dateOf(addDays(today, 30 + (n % 5) * 40)) : null,
        dateOfBirth: dateOf(`${1966 + (n % 30)}-${String(((n * 5) % 12) + 1).padStart(2, "0")}-${String(((n * 7) % 27) + 1).padStart(2, "0")}`),
        phone: `+256 700 000 ${String(n).padStart(3, "0")}`,
        machineUserId: String(n),
        address: n % 7 === 0 ? null : ["Ntinda", "Kireka", "Najjera", "Bweyogerere", "Kansanga", "Mukono", "Entebbe Road"][n % 7] + ", Kampala",
        nextOfKinName: n % 9 === 0 ? null : `${["Rose", "James", "Sarah", "Mark", "Grace", "Paul"][n % 6]} ${p.last}`,
        nextOfKinRelation: n % 9 === 0 ? null : ["Spouse", "Brother", "Sister", "Parent"][n % 4],
        nextOfKinPhone: n % 9 === 0 ? null : `+256 700 000 ${String(n + 300).padStart(3, "0")}`,
        email: `${p.first}.${p.last}@example.org`.toLowerCase(),
        departmentId: deptId[p.dept],
        unitId: p.unit ? unitId[p.unit] : null,
      },
    });
    ids[`${p.first} ${p.last}`] = s.id;
    const privileged = (p.roles ?? []).some((r) => r === "HR" || r === "EXECUTIVE" || r === "ADMIN");
    const withKey = privileged && !(p.first === "Robert" && p.last === "Kizza");
    await db.user.create({
      data: {
        staffId: s.id, passwordHash, roles: ["STAFF", ...(p.roles ?? [])], mustChangePassword: false,
        ...(withKey ? { totpSecret: seal(SAMPLE_TWO_STEP_KEY), totpEnabledAt: new Date() } : {}),
      },
    });
  }

  // heads and supervisors: each person reports to their department head; heads report to the Permanent Secretary
  const ps = people.find((p) => p.ps)!;
  for (const p of people.filter((x) => x.head)) {
    await db.department.update({ where: { id: deptId[p.dept] }, data: { headStaffId: ids[`${p.first} ${p.last}`] } });
  }
  for (const p of people) {
    const me = ids[`${p.first} ${p.last}`];
    const head = people.find((x) => x.head && x.dept === p.dept)!;
    const sup = p.ps ? null : p.head ? ids[`${ps.first} ${ps.last}`] : ids[`${head.first} ${head.last}`];
    if (sup && sup !== me) await db.staff.update({ where: { id: me }, data: { supervisorId: sup } });
  }

  // leave history, relative to today, so the screens always have something real to show
  const id = (name: string) => ids[name];
  let k = 0;
  const leave = async (who: string, type: string, first: Ymd, back: Ymd, status: "SUBMITTED" | "RECOMMENDED" | "APPROVED", cover?: string) => {
    const last = lastDayBefore(back, holidaySet);
    const sup = (await db.staff.findUnique({ where: { id: id(who) } }))!.supervisorId;
    const hr = (await db.user.findFirst({ where: { roles: { has: "HR" } } }))!;
    const supUser = sup ? await db.user.findUnique({ where: { staffId: sup } }) : null;
    await db.leaveRequest.create({
      data: {
        staffId: id(who), typeCode: type, firstDay: dateOf(first), lastDay: dateOf(last), returnDay: dateOf(back),
        workingDays: countWorkingDays(first, last, holidaySet), coverStaffId: cover ? id(cover) : null, status,
        recommendedById: status !== "SUBMITTED" ? supUser?.id : null, recommendedAt: status !== "SUBMITTED" ? new Date() : null,
        decidedById: status === "APPROVED" ? hr.id : null, decidedAt: status === "APPROVED" ? new Date() : null,
        idempotencyKey: `seed-${++k}`,
      },
    });
  };
  // earlier this year (approved)
  await leave("Grace Nakato", "ANNUAL", `${year}-08-03`, `${year}-08-19`, "APPROVED", "Peter Okello"); // 12 days
  await leave("Joseph Kato", "ANNUAL", `${year}-06-15`, `${year}-06-29`, "APPROVED");
  await leave("Brian Mugisha", "ANNUAL", `${year}-04-13`, `${year}-04-27`, "APPROVED");
  // waiting
  const m1 = nextMonday(today);
  await leave("Grace Nakato", "ANNUAL", m1, addDays(m1, 7), "SUBMITTED", "Peter Okello");
  await leave("Joseph Kato", "SICK", addDays(today, -2), addDays(today, 2), "RECOMMENDED");
  await leave("Brian Mugisha", "ANNUAL", addDays(m1, 7), addDays(m1, 21), "RECOMMENDED", "Daniel Odongo");
  await leave("Winnie Ayebare", "ANNUAL", addDays(m1, 2), addDays(m1, 4), "SUBMITTED", "Kenneth Obbo");

  // ---- out of office (relative to today) ----
  const hr = (await db.user.findFirst({ where: { roles: { has: "HR" } } }))!;
  const sarahUser = (await db.user.findUnique({ where: { staffId: id("Sarah Atim") } }))!;
  await db.outOfOfficeRequest.createMany({ data: [
    { staffId: id("Esther Namubiru"), kind: "PERMISSION", day: dateOf(today), lastDay: dateOf(today), leaveAt: "14:00", backAt: "16:00", place: "Mulago Hospital", purpose: "Medical appointment", status: "SUBMITTED", idempotencyKey: "seed-out-1" },
    { staffId: id("Peter Okello"), kind: "FIELD_DUTY", day: dateOf(today), lastDay: dateOf(today), leaveAt: "09:00", backAt: "16:30", place: "Mukono", purpose: "Integrity training for district staff", status: "APPROVED", decidedById: sarahUser.id, decidedAt: new Date(), idempotencyKey: "seed-out-2" },
    { staffId: id("Alex Ssemanda"), kind: "FIELD_DUTY", day: dateOf(addDays(today, 2)), lastDay: dateOf(addDays(today, 3)), leaveAt: "08:00", backAt: "17:00", place: "Gulu", purpose: "Regional sensitisation", status: "SUBMITTED", idempotencyKey: "seed-out-3" },
  ] });

  // ---- staff files: small sample PDFs; a few files are left incomplete so the alerts have something to show ----
  const pdf = Buffer.from("%PDF-1.4\n% Sample document for the DEI Staff Portal (made up)\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");
  const required = ["Appointment letter", "Academic certificates", "National ID copy", "Next of kin form"];
  const docs = [];
  const uploads: (() => Promise<void>)[] = [];
  let j = 0;
  for (const p of people) {
    j++;
    for (const category of required) {
      if ((j % 11 === 0 && category === "Next of kin form") || (j % 13 === 0 && category === "Academic certificates")) continue;
      const storageKey = `${randomUUID()}.pdf`;
      uploads.push(() => writeStored(storageKey, pdf, "application/pdf"));
      docs.push({ staffId: id(`${p.first} ${p.last}`), category, title: category, storageKey, mimeType: "application/pdf", sizeBytes: pdf.length, restricted: category === "National ID copy", uploadedById: hr.id });
    }
  }
  // ten at a time: quick on disk, and keeps Vercel Blob uploads for the online demo to a minute or so
  for (let k = 0; k < uploads.length; k += 10) await Promise.all(uploads.slice(k, k + 10).map((u) => u()));
  await db.staffDocument.createMany({ data: docs });

  // ---- fingerprint sign-ins for the last two weeks and today (made up) ----
  const nowKampala = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Kampala", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date());
  const approvedLeave = await db.leaveRequest.findMany({ where: { status: "APPROVED" } });
  const recs = [];
  for (let back = 14; back >= 0; back--) {
    const d = addDays(today, -back);
    if (weekday(d) === 0 || weekday(d) === 6 || holidaySet.has(d)) continue;
    let i = 0;
    for (const p of people) {
      i++;
      const sid = id(`${p.first} ${p.last}`);
      if (approvedLeave.some((l) => l.staffId === sid && dateOf(d) >= l.firstDay && dateOf(d) <= l.lastDay)) continue;
      if (back === 0 && p.first === "Peter" && p.last === "Okello") continue; // on field duty today
      if ((i * 7 + back) % 23 === 0) continue; // the odd day with no sign-in
      const lateBy = (i + back) % 9 === 0 ? 10 + ((i * 3) % 40) : 0;
      const mins = 7 * 60 + 25 + ((i * 13 + back * 7) % 34) + lateBy; // 7:25 to about 8:40
      const inT = `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;
      if (back === 0 && inT > nowKampala) continue; // not yet
      const outMins = 17 * 60 + ((i * 5 + back) % 50);
      const outT = `${String(Math.floor(outMins / 60)).padStart(2, "0")}:${String(outMins % 60).padStart(2, "0")}`;
      recs.push({ staffId: sid, day: dateOf(d), firstIn: new Date(`${d}T${inT}:00+03:00`), lastOut: back === 0 ? null : new Date(`${d}T${outT}:00+03:00`), source: "FINGERPRINT" as const, confirmedAt: back > 0 ? new Date() : null });
    }
  }
  await db.attendanceRecord.createMany({ data: recs });

  // ---- appraisals: this financial year at different steps, and one filed from last year (made up) ----
  const fy = Number(today.slice(5, 7)) >= 7 ? year : year - 1;
  const sarahU = sarahUser.id;
  const psUser = (await db.user.findUnique({ where: { staffId: id("Charles Opio") } }))!;
  const T = (objective: string, measure: string) => ({ objective, measure });
  const appraisal = async (who: string, fyStart: number, status: "PLANNING" | "TARGETS_SENT" | "TARGETS_AGREED" | "SELF_DONE" | "RATED" | "FILED", targets: { objective: string; measure: string }[], scores?: { self: number[]; score?: number[] }, byUserId = sarahU) => {
    const past = (n: number) => new Date(Date.now() - n * 86_400_000);
    const step = ["PLANNING", "TARGETS_SENT", "TARGETS_AGREED", "SELF_DONE", "RATED", "FILED"].indexOf(status);
    await db.appraisal.create({
      data: {
        staffId: id(who), fyStart, status,
        targetsSentAt: step >= 1 ? past(140) : null,
        targetsAgreedAt: step >= 2 ? past(130) : null, targetsAgreedById: step >= 2 ? byUserId : null,
        selfDoneAt: step >= 3 ? past(6) : null,
        ratedAt: step >= 4 ? past(3) : null, ratedById: step >= 4 ? byUserId : null,
        appraiserComment: step >= 4 ? "Reliable and thorough. Next year, take the lead on the district reports." : null,
        filedAt: step >= 5 ? past(1) : null, filedById: step >= 5 ? hr.id : null,
        targets: { create: targets.map((t, i) => ({ position: i + 1, ...t, selfScore: scores?.self[i] ?? null, score: scores?.score?.[i] ?? null })) },
      },
    });
  };
  const ethicsTargets = [
    T("Run integrity training for staff of 6 district local governments", "6 trainings held, with attendance lists, by 30 June"),
    T("Follow up declarations of income, assets and liabilities in the Ethics department's districts", "Quarterly follow-up report sent to the Head of Ethics"),
    T("Write the department's half-year report", "Report submitted by 31 January"),
  ];
  await appraisal("Grace Nakato", fy - 1, "FILED", ethicsTargets, { self: [4, 4, 5], score: [4, 3, 5] });
  await appraisal("Grace Nakato", fy, "TARGETS_AGREED", ethicsTargets);
  await appraisal("Peter Okello", fy, "TARGETS_SENT", ethicsTargets.slice(0, 2));
  await appraisal("Winnie Ayebare", fy, "SELF_DONE", ethicsTargets, { self: [4, 3, 4] });
  await appraisal("Kenneth Obbo", fy, "RATED", ethicsTargets.slice(1), { self: [4, 4], score: [4, 3] });
  await appraisal("Joseph Kato", fy, "PLANNING", ethicsTargets.slice(0, 1));
  await appraisal("Henry Wasswa", fy, "TARGETS_SENT", [
    T("Clear the Directorate's internal audit queries", "All queries answered within 30 days"),
    T("Prepare the budget framework paper for the next financial year", "Paper submitted on time"),
  ], undefined, psUser.id);

  // ---- recruitment (made-up applicants; phones in the fictional block) ----
  const vac = async (title: string, dept: string, scale: string, terms: Terms, posts: number, closesOn: Ymd, status: "OPEN" | "CLOSED", notes: string, people: [string, string, Gender, string, "APPLIED" | "SHORTLISTED" | "INTERVIEWED" | "NOT_TAKEN", number?][]) => {
    const v = await db.vacancy.create({ data: { title, departmentId: deptId[dept], salaryScale: scale, terms, posts, closesOn: dateOf(closesOn), status, notes, createdById: hr.id } });
    let q = 0;
    for (const [first, last, g, qualification, stage, score] of people) {
      q++;
      await db.applicant.create({ data: {
        vacancyId: v.id, firstName: first, lastName: last, gender: g, qualification, stage,
        phone: `+256 700 000 ${String(500 + q + (status === "OPEN" ? 0 : 20)).padStart(3, "0")}`, email: `${first}.${last}@example.org`.toLowerCase(),
        interviewOn: stage === "INTERVIEWED" ? dateOf(addDays(today, -3)) : null, interviewScore: stage === "INTERVIEWED" ? score : null,
        note: stage === "NOT_TAKEN" ? "Did not meet the minimum qualification" : null, createdById: hr.id,
      } });
    }
  };
  await vac("Ethics Officer", DEPARTMENTS[0], "U5", "PERMANENT", 2, addDays(today, 10), "OPEN", "Advertised on the Directorate's notice board and website.", [
    ["Moreen", "Nakalema", F, "Bachelor of Arts in Ethics and Development Studies", "APPLIED"],
    ["Arthur", "Mugerwa", M, "Bachelor of Laws", "APPLIED"],
    ["Brenda", "Nakitto", F, "Bachelor of Social Work and Social Administration", "SHORTLISTED"],
    ["Collins", "Opiyo", M, "Bachelor of Public Administration", "SHORTLISTED"],
    ["Juliet", "Akankwasa", F, "Master of Arts in Public Administration", "INTERVIEWED", 78],
  ]);
  await vac("Driver", DEPARTMENTS[2], "U8", "CONTRACT", 1, addDays(today, -5), "CLOSED", "Valid class DL driving permit required.", [
    ["Kassim", "Lwanga", M, "Uganda Certificate of Education; driving permit class DL", "INTERVIEWED", 82],
    ["Vincent", "Etyang", M, "Uganda Certificate of Education; driving permit class B", "NOT_TAKEN"],
    ["Ronald", "Kasozi", M, "Uganda Advanced Certificate of Education; driving permit class DL", "INTERVIEWED", 64],
  ]);

  const count = await db.staff.count();
  console.log(`Seeded ${count} staff in ${DEPARTMENTS.length} departments, ${HOLIDAYS.length} public holidays, ${k} leave requests, ${docs.length} files, ${recs.length} sign-in days.`);
}

main().then(() => db.$disconnect()).catch(async (e) => { console.error(e); await db.$disconnect(); process.exit(1); });
