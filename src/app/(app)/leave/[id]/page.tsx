import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/dal";
import { requestForViewer } from "@/lib/leave/service";
import { PageHead } from "@/components/PageHead";
import { LeaveDetail } from "@/components/LeaveDetail";

export const metadata = { title: "Leave request" };

const DONE: Record<string, string> = {
  recommend: "Recommended. It has gone to the HR office.",
  approve: "Approved. The staff member has been told.",
  return: "Sent back with your note.",
  cancel: "Withdrawn.",
};

export default async function LeaveRequestPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ sent?: string; done?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const user = await requireUser();
  const v = await requestForViewer(user, id);
  if (!v) notFound(); // not found, or not this person's to see: the same answer either way
  const { r } = v;
  const back = v.isApplicant ? "/leave" : "/approvals";
  const title = v.isApplicant ? `${r.type.name} leave` : `${r.staff.firstName} ${r.staff.lastName}`;
  const sum = v.isApplicant ? "Your request" : `${r.staff.jobTitle} · ${r.staff.department.name}`;
  const msg = sp.sent ? "Sent. You will get an answer here." : sp.done ? DONE[sp.done] : null;
  return (
    <main className="shell-main form">
      <PageHead narrow title={title} sum={sum} back={back} overlap={false} />
      <div className="wrap narrow">
        <div className="content under stack">
          {msg ? <p className="ok-box" role="status">{msg}</p> : null}
          <LeaveDetail user={user} v={v} back={`/leave/${id}`} />
        </div>
      </div>
    </main>
  );
}
