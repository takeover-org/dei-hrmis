import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { ymdOf } from "@/lib/dates";
import { PageHead } from "@/components/PageHead";
import { StaffForm } from "../../StaffForm";
import { staffFormOptions } from "../../options";

export const metadata = { title: "Edit staff member" };

export default async function EditStaff({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("HR");
  const { id } = await params;
  const s = await db.staff.findUnique({ where: { id }, include: { user: true } });
  if (!s) notFound();
  const o = await staffFormOptions(id);
  const d = (x: Date | null) => (x ? ymdOf(x) : "");
  const initial: Record<string, string> = {
    id: s.id, staffNo: s.staffNo, machineUserId: s.machineUserId ?? "", firstName: s.firstName, lastName: s.lastName, otherNames: s.otherNames ?? "",
    gender: s.gender, dateOfBirth: d(s.dateOfBirth), phone: s.phone ?? "", email: s.email ?? "", address: s.address ?? "",
    nextOfKinName: s.nextOfKinName ?? "", nextOfKinPhone: s.nextOfKinPhone ?? "", nextOfKinRelation: s.nextOfKinRelation ?? "",
    jobTitle: s.jobTitle, salaryScale: s.salaryScale, terms: s.terms, departmentId: s.departmentId, unitId: s.unitId ?? "", supervisorId: s.supervisorId ?? "",
    dateJoined: d(s.dateJoined), confirmedOn: d(s.confirmedOn), contractEndsOn: d(s.contractEndsOn),
  };
  return (
    <main className="shell-main form">
      <PageHead narrow title={`${s.firstName} ${s.lastName}`} sum="Edit details" back={`/staff?open=${s.id}`} overlap={false} />
      <div className="wrap narrow"><StaffForm initial={initial} roles={s.user?.roles ?? []} {...o} /></div>
    </main>
  );
}
