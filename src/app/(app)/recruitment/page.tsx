import Link from "next/link";
import { hasRole, requireRole } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { showShort, todayYmd, ymdOf } from "@/lib/dates";
import { VACANCY_WORDS } from "@/lib/recruitment/service";
import { PageHead } from "@/components/PageHead";
import { Icon } from "@/components/Icon";

export const metadata = { title: "Recruitment" };

const PILL = { OPEN: "pill-green", CLOSED: "pill-amber", FILLED: "pill-plain", CANCELLED: "pill-plain" } as const;

export default async function Recruitment({ searchParams }: { searchParams: Promise<{ past?: string }> }) {
  const user = await requireRole("HR", "EXECUTIVE");
  const past = (await searchParams).past === "1";
  const isHr = hasRole(user, "HR");
  const vacancies = await db.vacancy.findMany({
    where: { status: past ? { in: ["FILLED", "CANCELLED"] } : { in: ["OPEN", "CLOSED"] } },
    include: { department: true, applicants: { select: { stage: true } } },
    orderBy: [{ status: "asc" }, { closesOn: "asc" }],
    take: 100,
  });
  const nPast = past ? vacancies.length : await db.vacancy.count({ where: { status: { in: ["FILLED", "CANCELLED"] } } });
  const nLive = past ? await db.vacancy.count({ where: { status: { in: ["OPEN", "CLOSED"] } } }) : vacancies.length;
  const today = todayYmd();

  return (
    <main className="shell-main">
      <PageHead narrow title="Recruitment" sum="Vacancies, applicants, shortlists and interviews" overlap={false}
        action={isHr ? <Link className="btn btn-filled" href="/recruitment/new"><Icon name="plus" small />New vacancy</Link> : undefined} />
      <div className="wrap narrow">
        <div className="content under stack">
          {isHr ? <Link className="btn btn-filled btn-block only-phone" href="/recruitment/new">New vacancy</Link> : null}
          <div className="chips" style={{ flexWrap: "wrap" }}>
            <Link className={`chip${past ? "" : " on"}`} href="/recruitment">Open and choosing <span className="n">{nLive}</span></Link>
            <Link className={`chip${past ? " on" : ""}`} href="/recruitment?past=1">Filled or cancelled <span className="n">{nPast}</span></Link>
          </div>
          <section className="card" aria-label="Vacancies">
            {vacancies.length === 0 ? (
              <div className="empty"><span className="ring"><Icon name="briefcase" /></span><p className="b">{past ? "Nothing here yet" : "No open vacancies"}</p><p className="t-sup muted">{isHr && !past ? "Add a vacancy when a post is approved for filling." : " "}</p></div>
            ) : vacancies.map((v) => {
              const n = (s: string) => v.applicants.filter((a) => a.stage === s).length;
              const closes = ymdOf(v.closesOn);
              return (
                <Link key={v.id} className="row" href={`/recruitment/${v.id}`}>
                  <span className="ini ic"><Icon name="briefcase" small /></span>
                  <span className="grow">
                    <span className="title" style={{ display: "block" }}>{v.title}{v.posts > 1 ? ` (${v.posts} posts)` : ""}</span>
                    <span className="sub">{v.department.name} · {v.salaryScale} · {v.status === "OPEN" ? `${closes < today ? "Closed" : "Closes"} ${showShort(closes)}` : VACANCY_WORDS[v.status]}</span>
                    <span className="sub">{v.applicants.length} applied · {n("SHORTLISTED") + n("INTERVIEWED") + n("APPOINTED")} shortlisted · {n("APPOINTED")} appointed</span>
                  </span>
                  <span className={`pill ${PILL[v.status]}`}>{VACANCY_WORDS[v.status]}</span>
                </Link>
              );
            })}
          </section>
          <p className="t-sup muted">Posts filled through the Public Service Commission are recorded here too, so the office can follow each one. Applicant details are seen only by the HR office and the Permanent Secretary.</p>
        </div>
      </div>
    </main>
  );
}
