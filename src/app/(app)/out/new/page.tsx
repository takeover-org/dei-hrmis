import { randomUUID } from "node:crypto";
import { requireUser } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { todayYmd } from "@/lib/dates";
import { PageHead } from "@/components/PageHead";
import { OutForm } from "./OutForm";

export const metadata = { title: "Leave the office" };

export default async function NewOut() {
  const u = await requireUser();
  const me = await db.staff.findUniqueOrThrow({ where: { id: u.staffId }, include: { supervisor: true } });
  const goesTo = me.supervisor ? `${me.supervisor.firstName} ${me.supervisor.lastName}, your Head of Unit` : "the HR office";
  return (
    <main className="shell-main form">
      <PageHead narrow title="Leave the office" sum="Ask before you go, so the register shows where you are" back="/out" overlap={false} />
      <div className="wrap narrow">
        <OutForm today={todayYmd()} goesTo={goesTo} sendLabel={me.supervisor ? "Send to Head of Unit" : "Send to HR office"} idempotencyKey={randomUUID()} />
      </div>
    </main>
  );
}
