import Link from "next/link";
import { notFound } from "next/navigation";
import { hasRole, requireRole } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { showShort, ymdOf } from "@/lib/dates";
import { STAGE_PILL, STAGE_WORDS, VACANCY_WORDS } from "@/lib/recruitment/service";
import type { ApplicantStage } from "@/generated/prisma/enums";
import { PageHead } from "@/components/PageHead";
import { Icon } from "@/components/Icon";
import { VacancyTools } from "./VacancyTools";

export const metadata = { title: "Vacancy" };

const TERMS = { PERMANENT: "Permanent", CONTRACT: "Contract", PROBATION: "Probation", TEMPORARY: "Temporary" } as const;
const DONE: Record<string, string> = {
  created: "Vacancy added. Add applicants as their applications come in.", added: "Applicant added.",
  closed: "Applications closed. Shortlist and interview.", open: "Opened again for applications.", filled: "Marked as filled.", cancelled: "Vacancy cancelled.",
};
const ORDER: ApplicantStage[] = ["APPLIED", "SHORTLISTED", "INTERVIEWED", "APPOINTED", "NOT_TAKEN", "WITHDRAWN"];

export default async function VacancyPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ done?: string; stage?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const user = await requireRole("HR", "EXECUTIVE");
  const isHr = hasRole(user, "HR");
  const v = await db.vacancy.findUnique({ where: { id }, include: { department: true, applicants: { orderBy: [{ interviewScore: { sort: "desc", nulls: "last" } }, { createdAt: "asc" }] } } });
  if (!v) notFound();
  const stage = ORDER.includes(sp.stage as ApplicantStage) ? (sp.stage as ApplicantStage) : null;
  const shown = stage ? v.applicants.filter((a) => a.stage === stage) : v.applicants;
  const appointed = v.applicants.filter((a) => a.stage === "APPOINTED").length;
  const live = v.status === "OPEN" || v.status === "CLOSED";

  return (
    <main className="shell-main">
      <PageHead narrow title={v.title} sum={`${v.department.name} · ${v.salaryScale} · ${TERMS[v.terms]}`} back="/recruitment" overlap={false}
        action={isHr && live ? <Link className="btn btn-filled" href={`/recruitment/${v.id}/add`}><Icon name="plus" small />Add applicant</Link> : undefined} />
      <div className="wrap narrow">
        <div className="content under stack">
          {sp.done && DONE[sp.done] ? <p className="ok-box" role="status">{DONE[sp.done]}</p> : null}
          <section className="card card-pad gap12">
            <p style={{ display: "flex", gap: 8, alignItems: "center" }}><span className={`pill ${v.status === "OPEN" ? "pill-green" : v.status === "CLOSED" ? "pill-amber" : "pill-plain"}`}>{VACANCY_WORDS[v.status]}</span></p>
            <div className="facts">
              <div><p className="lab">Posts</p><p className="val">{v.posts}</p></div>
              <div><p className="lab">Applications close</p><p className="val">{showShort(ymdOf(v.closesOn))}</p></div>
              <div><p className="lab">Applied</p><p className="val">{v.applicants.length}</p></div>
              <div><p className="lab">Appointed</p><p className="val">{appointed} of {v.posts}</p></div>
            </div>
            {v.notes ? <p className="t-sup"><span className="muted">Notes: </span>{v.notes}</p> : null}
            {v.statusNote ? <p className="t-sup"><span className="muted">{v.status === "CANCELLED" ? "Why cancelled: " : "Note: "}</span>{v.statusNote}</p> : null}
            {isHr && v.status === "CLOSED" && appointed >= v.posts ? <p className="t-sup">All posts are appointed. Mark the vacancy as filled.</p> : null}
          </section>
          {isHr && live ? <Link className="btn btn-filled btn-block only-phone" href={`/recruitment/${v.id}/add`}>Add applicant</Link> : null}

          <section className="card" aria-label="Applicants">
            <div className="card-head"><h2 className="t-row">Applicants</h2><span className="t-sup muted">{v.applicants.length}</span></div>
            <div className="chips" style={{ padding: "0 16px 12px", flexWrap: "wrap" }}>
              <Link className={`chip${stage ? "" : " on"}`} href={`/recruitment/${v.id}`}>All <span className="n">{v.applicants.length}</span></Link>
              {ORDER.slice(0, 4).map((s) => <Link key={s} className={`chip${stage === s ? " on" : ""}`} href={`/recruitment/${v.id}?stage=${s}`}>{STAGE_WORDS[s]} <span className="n">{v.applicants.filter((a) => a.stage === s).length}</span></Link>)}
            </div>
            {shown.length === 0 ? (
              <div className="empty"><span className="ring"><Icon name="users" /></span><p className="b">No applicants {stage ? "at this stage" : "yet"}</p></div>
            ) : shown.map((a) => (
              <Link key={a.id} className="row" href={`/recruitment/${v.id}/${a.id}`}>
                <span className="ini">{a.firstName[0]}{a.lastName[0]}</span>
                <span className="grow"><span className="title" style={{ display: "block" }}>{a.firstName} {a.lastName}</span>
                  <span className="sub">{a.qualification}{a.interviewScore !== null ? ` · interview ${a.interviewScore}/100` : ""}</span></span>
                <span className={`pill ${STAGE_PILL[a.stage]}`}>{STAGE_WORDS[a.stage]}</span>
              </Link>
            ))}
          </section>

          {isHr && (v.status === "OPEN" || v.status === "CLOSED") ? <VacancyTools id={v.id} status={v.status} /> : null}
        </div>
      </div>
    </main>
  );
}
