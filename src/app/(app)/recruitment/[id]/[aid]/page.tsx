import Link from "next/link";
import { notFound } from "next/navigation";
import { hasRole, requireRole } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { showShort, todayYmd, ymdOf } from "@/lib/dates";
import { NEXT_STAGES, STAGE_PILL, STAGE_WORDS } from "@/lib/recruitment/service";
import { PageHead } from "@/components/PageHead";
import { Icon } from "@/components/Icon";
import { ApplicantTools } from "./ApplicantTools";

export const metadata = { title: "Applicant" };

const DONE: Record<string, string> = { shortlisted: "Shortlisted.", interviewed: "Interview recorded.", not_taken: "Recorded as not taken.", withdrawn: "Recorded as withdrawn." };

export default async function ApplicantPage({ params, searchParams }: { params: Promise<{ id: string; aid: string }>; searchParams: Promise<{ done?: string }> }) {
  const [{ id, aid }, sp] = await Promise.all([params, searchParams]);
  const user = await requireRole("HR", "EXECUTIVE");
  const a = await db.applicant.findUnique({ where: { id: aid }, include: { vacancy: { include: { department: true } } } });
  if (!a || a.vacancyId !== id) notFound();
  const isHr = hasRole(user, "HR");
  const live = a.vacancy.status === "OPEN" || a.vacancy.status === "CLOSED";
  const canAppoint = isHr && live && a.stage === "INTERVIEWED" && !a.staffId;
  return (
    <main className="shell-main form">
      <PageHead narrow title={`${a.firstName} ${a.lastName}`} sum={`Applicant · ${a.vacancy.title}`} back={`/recruitment/${a.vacancyId}`} overlap={false} />
      <div className="wrap narrow">
        <div className="content under stack">
          {sp.done && DONE[sp.done] ? <p className="ok-box" role="status">{DONE[sp.done]}</p> : null}
          <section className="card card-pad gap12">
            <p style={{ display: "flex", gap: 8, alignItems: "center" }}><span className={`pill ${STAGE_PILL[a.stage]}`}>{STAGE_WORDS[a.stage]}</span><span className="t-sup muted">{a.vacancy.department.name}</span></p>
            <div className="facts">
              <div><p className="lab">Gender</p><p className="val">{a.gender === "FEMALE" ? "Female" : "Male"}</p></div>
              <div><p className="lab">Phone</p><p className="val">{a.phone ?? "Not given"}</p></div>
              <div><p className="lab">Email</p><p className="val" style={{ wordBreak: "break-word" }}>{a.email ?? "Not given"}</p></div>
              <div><p className="lab">Added</p><p className="val">{showShort(todayYmd(a.createdAt))}</p></div>
              {a.interviewOn ? <div><p className="lab">Interviewed</p><p className="val">{showShort(ymdOf(a.interviewOn))}</p></div> : null}
              {a.interviewScore !== null ? <div><p className="lab">Interview score</p><p className="val">{a.interviewScore} of 100</p></div> : null}
            </div>
            <p className="t-sup"><span className="muted">Qualification: </span>{a.qualification}</p>
            {a.note ? <p className="t-sup"><span className="muted">Note: </span>{a.note}</p> : null}
            {a.cvKey ? <a className="btn btn-tonal" href={`/recruitment/cv/${a.id}`} aria-label={`Download CV of ${a.firstName} ${a.lastName}`}><Icon name="download" small />Download CV</a> : <p className="t-sup muted">No CV added.</p>}
            {a.staffId ? <Link className="link" href={`/staff?open=${a.staffId}`}>Open their staff record</Link> : null}
          </section>
          {canAppoint ? (
            <section className="card card-pad gap12">
              <h2 className="t-row">Appoint</h2>
              <p className="t-sup">Once the appointment is approved, add them as a staff member. Their details are filled in for you, and they get an account.</p>
              <Link className="btn btn-filled btn-block" href={`/staff/new?applicant=${a.id}`}>Add as staff member</Link>
            </section>
          ) : null}
          {isHr && live && NEXT_STAGES[a.stage].length ? <ApplicantTools id={a.id} vacancyId={a.vacancyId} next={NEXT_STAGES[a.stage]} today={todayYmd()} /> : null}
        </div>
      </div>
    </main>
  );
}
