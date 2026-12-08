/* Creates a portal account on a real server: the first HR officer (who then adds everyone else in the portal),
   or a system administrator. Asks a few questions and prints a temporary password, shown once.
   Usage (Docker): docker compose run --rm tools pnpm first-account */
import { randomInt } from "node:crypto";
import { createInterface } from "node:readline/promises";
import { hash } from "@node-rs/argon2";
import { connect } from "./connect";
import { dateOf, isYmd, todayYmd } from "../src/lib/dates";
import type { Role } from "../src/generated/prisma/enums";

const db = connect();
const rl = createInterface({ input: process.stdin, output: process.stdout });
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

async function ask(q: string, ok: (a: string) => boolean = (a) => a.length > 0): Promise<string> {
  for (;;) {
    const a = (await rl.question(q)).trim();
    if (ok(a)) return a;
    console.log("  Please try again.");
  }
}

async function main() {
  const departments = await db.department.findMany({ where: { archivedAt: null }, orderBy: { name: "asc" } });
  if (!departments.length) throw new Error("No departments yet. Run `pnpm db:setup` first.");
  console.log("New portal account. Everything can be corrected later in the portal (Staff).\n");
  const staffNo = (await ask("Staff number (e.g. DEI/0094): ")).toUpperCase();
  if (await db.staff.findUnique({ where: { staffNo } })) throw new Error(`${staffNo} already exists.`);
  const firstName = await ask("First name: ");
  const lastName = await ask("Last name: ");
  const gender = (await ask("Gender (F or M): ", (a) => /^[fm]$/i.test(a))).toUpperCase() === "F" ? "FEMALE" : "MALE";
  const jobTitle = await ask("Job title: ");
  const salaryScale = (await ask("Salary scale (U1 to U8): ", (a) => /^u[1-8]$/i.test(a))).toUpperCase();
  departments.forEach((d, i) => console.log(`  ${i + 1}. ${d.name}`));
  const dept = departments[Number(await ask("Department number: ", (a) => Number(a) >= 1 && Number(a) <= departments.length)) - 1];
  const joined = await ask(`Date of appointment (YYYY-MM-DD, Enter for today): `, (a) => a === "" || isYmd(a));
  const kind = await ask("Role: 1 = HR office, 2 = system administrator, 3 = both: ", (a) => ["1", "2", "3"].includes(a));
  const roles: Role[] = ["STAFF", ...(kind !== "2" ? (["HR"] as Role[]) : []), ...(kind !== "1" ? (["ADMIN"] as Role[]) : [])];

  const pick = () => Array.from({ length: 4 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
  const pw = `${pick()}-${pick()}-${pick()}`;
  await db.$transaction(async (tx) => {
    const s = await tx.staff.create({ data: { staffNo, firstName, lastName, gender, jobTitle, salaryScale, terms: "PERMANENT", dateJoined: dateOf(joined || todayYmd()), departmentId: dept.id } });
    const u = await tx.user.create({ data: { staffId: s.id, passwordHash: await hash(pw), roles, mustChangePassword: true } });
    await tx.auditLog.create({ data: { action: "staff.create-by-script", entity: "Staff", entityId: s.id, detail: { roles, by: "scripts/first-account.ts", userId: u.id } } });
  });
  console.log(`\nAccount created for ${firstName} ${lastName} (${roles.join(", ")}).`);
  console.log(`Temporary password (shown only now): ${pw}`);
  console.log("At first sign-in they set up two-step sign-in on their phone and choose their own password.");
}

main().then(async () => { rl.close(); await db.$disconnect(); }).catch(async (err) => { console.error(err instanceof Error ? err.message : err); rl.close(); await db.$disconnect(); process.exit(1); });
