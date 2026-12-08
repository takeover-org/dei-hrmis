import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { PageHead } from "@/components/PageHead";
import { ApplicantForm } from "./ApplicantForm";

export const metadata = { title: "Add applicant" };

export default async function AddApplicant({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireRole("HR");
  const v = await db.vacancy.findUnique({ where: { id } });
  if (!v || v.status === "FILLED" || v.status === "CANCELLED") notFound();
  return (
    <main className="shell-main form">
      <PageHead narrow title="Add applicant" sum={v.title} back={`/recruitment/${v.id}`} overlap={false} />
      <div className="wrap narrow"><ApplicantForm vacancyId={v.id} /></div>
    </main>
  );
}
