/* First-time set-up for a real server, safe to run again: adds the departments, units, leave types, annual leave days,
   public holidays and default settings that are missing. It never deletes or overwrites anything HR has changed,
   and it adds no people. Run after `prisma migrate deploy`. */
import { connect } from "./connect";
import { dateOf } from "../src/lib/dates";
import { DEPARTMENTS, ENTITLEMENT, FA_UNITS, HOLIDAYS, LEAVE_TYPES, SETTINGS } from "../prisma/reference";

const db = connect();

async function main() {
  const added: string[] = [];
  for (const name of DEPARTMENTS) {
    if (!(await db.department.findUnique({ where: { name } }))) {
      await db.department.create({ data: { name } });
      added.push(`department ${name}`);
    }
  }
  const fa = await db.department.findUniqueOrThrow({ where: { name: "Finance and Administration" } });
  for (const name of FA_UNITS) {
    if (!(await db.unit.findUnique({ where: { departmentId_name: { departmentId: fa.id, name } } }))) {
      await db.unit.create({ data: { name, departmentId: fa.id } });
      added.push(`unit ${name}`);
    }
  }
  const t = await db.leaveType.createMany({ data: LEAVE_TYPES, skipDuplicates: true });
  const e = await db.annualEntitlement.createMany({ data: Object.entries(ENTITLEMENT).map(([salaryScale, days]) => ({ salaryScale, days })), skipDuplicates: true });
  const h = await db.publicHoliday.createMany({ data: HOLIDAYS.map(([d, name]) => ({ date: dateOf(d), name })), skipDuplicates: true });
  const s = await db.setting.createMany({ data: SETTINGS, skipDuplicates: true });
  console.log(`Set-up done. Added ${added.length} departments and units, ${t.count} leave types, ${e.count} leave scales, ${h.count} holidays, ${s.count} settings.`);
}

main().then(() => db.$disconnect()).catch(async (err) => { console.error(err); await db.$disconnect(); process.exit(1); });
