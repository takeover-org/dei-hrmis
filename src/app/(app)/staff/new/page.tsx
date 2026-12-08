import { requireRole } from "@/lib/auth/dal";
import { PageHead } from "@/components/PageHead";
import { StaffForm } from "../StaffForm";
import { staffFormOptions } from "../options";
import { appointable } from "@/lib/recruitment/service";

export const metadata = { title: "Add staff member" };

export default async function NewStaff({ searchParams }: { searchParams: Promise<{ applicant?: string }> }) {
  await requireRole("HR");
  const sp = await searchParams;
  const [o, a] = await Promise.all([staffFormOptions(), sp.applicant ? appointable(sp.applicant) : null]);
  // appointing an applicant: their details and the post's are filled in
  const initial: Record<string, string> = a
    ? { applicantId: a.id, firstName: a.firstName, lastName: a.lastName, gender: a.gender, phone: a.phone ?? "", email: a.email ?? "", jobTitle: a.vacancy.title, salaryScale: a.vacancy.salaryScale, terms: a.vacancy.terms, departmentId: a.vacancy.departmentId }
    : { terms: "PERMANENT" };
  return (
    <main className="shell-main form">
      <PageHead narrow title="Add staff member" sum={a ? `Appointing ${a.firstName} ${a.lastName} from recruitment` : "They get an account with a temporary password"} back={a ? `/recruitment/${a.vacancyId}/${a.id}` : "/staff"} overlap={false} />
      <div className="wrap narrow"><StaffForm initial={initial} roles={[]} {...o} /></div>
    </main>
  );
}
