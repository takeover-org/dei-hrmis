import { requireRole } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { todayYmd } from "@/lib/dates";
import { PageHead } from "@/components/PageHead";
import { VacancyForm } from "./VacancyForm";

export const metadata = { title: "New vacancy" };

export default async function NewVacancy() {
  await requireRole("HR");
  const departments = await db.department.findMany({ where: { archivedAt: null }, orderBy: { name: "asc" }, select: { id: true, name: true } });
  return (
    <main className="shell-main form">
      <PageHead narrow title="New vacancy" sum="A post the office is filling" back="/recruitment" overlap={false} />
      <div className="wrap narrow"><VacancyForm departments={departments} today={todayYmd()} /></div>
    </main>
  );
}
