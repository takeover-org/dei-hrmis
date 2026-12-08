import { randomUUID } from "node:crypto";
import { requireUser } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { balances, holidaySet } from "@/lib/leave/service";
import { todayYmd, yearOf } from "@/lib/dates";
import { PageHead } from "@/components/PageHead";
import { ApplyForm } from "./ApplyForm";

export const metadata = { title: "Apply for leave" };

export default async function ApplyPage() {
  const u = await requireUser();
  const year = yearOf(todayYmd());
  const [bal, balNext, types, people, holidays, me] = await Promise.all([
    balances(u.staffId, year),
    balances(u.staffId, year + 1),
    db.leaveType.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    db.staff.findMany({ where: { status: "SERVING", departmentId: u.departmentId, NOT: { id: u.staffId } }, orderBy: [{ firstName: "asc" }], select: { id: true, firstName: true, lastName: true } }),
    holidaySet(),
    db.staff.findUniqueOrThrow({ where: { id: u.staffId }, include: { supervisor: true } }),
  ]);
  const options = types
    .filter((t) => !t.gender || t.gender === u.gender)
    .map((t) => {
      const b = bal.find((x) => x.typeCode === t.code);
      const hint = t.code === "ANNUAL" || t.code === "SPECIAL" ? `${b?.left ?? 0} days left` : t.hint;
      const n = balNext.find((x) => x.typeCode === t.code);
      const leftByYear = t.code === "SICK" ? {} : { [year]: b?.left ?? null, [year + 1]: n?.left ?? null };
      return { code: t.code, name: t.name, hint, leftByYear };
    });
  const annualLeft = bal.find((b) => b.typeCode === "ANNUAL")?.left ?? 0;
  const goesTo = me.supervisor ? `${me.supervisor.firstName} ${me.supervisor.lastName}, your Head of Unit` : "the HR office";
  return (
    <main className="shell-main form">
      <PageHead narrow title="Apply for leave" sum={`You have ${annualLeft} annual days left this year`} back="/" overlap={false} />
      <div className="wrap narrow">
        <ApplyForm
          options={options}
          people={people.map((p) => ({ id: p.id, name: `${p.firstName} ${p.lastName}` }))}
          holidays={[...holidays]}
          today={todayYmd()}
          goesTo={goesTo}
          sendLabel={me.supervisor ? "Send to Head of Unit" : "Send to HR office"}
          idempotencyKey={randomUUID()}
        />
      </div>
    </main>
  );
}
