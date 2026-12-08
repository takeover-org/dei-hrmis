import Link from "next/link";
import { hasRole, requireUser } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { appraisalBoard, currentFy } from "@/lib/appraisal/service";
import { fyLabel, STATUS_WORDS } from "@/lib/appraisal/rules";
import { PageHead } from "@/components/PageHead";
import { Icon } from "@/components/Icon";
import { AppraisalStatus } from "@/components/AppraisalStatus";
import { startAppraisalAction } from "./actions";

export const metadata = { title: "Appraisals" };

type Filter = "all" | "none" | "behind" | "done";
const FILTERS: [Filter, string][] = [["all", "Everyone"], ["none", "Not started"], ["behind", "In progress"], ["done", "Scored or filed"]];

export default async function Appraisals({ searchParams }: { searchParams: Promise<{ fy?: string; s?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const now = currentFy();
  const fy = /^\d{4}$/.test(sp.fy ?? "") && Number(sp.fy) <= now && Number(sp.fy) >= now - 5 ? Number(sp.fy) : now;
  const office = hasRole(user, "HR", "EXECUTIVE");
  const filter: Filter = FILTERS.some(([f]) => f === sp.s) ? (sp.s as Filter) : "all";

  const [mine, team, board, ps] = await Promise.all([
    db.appraisal.findUnique({ where: { staffId_fyStart: { staffId: user.staffId, fyStart: fy } }, include: { targets: { where: { archivedAt: null }, select: { id: true } } } }),
    appraisalBoard(fy, { supervisorId: user.staffId }),
    office ? appraisalBoard(fy) : Promise.resolve([]),
    db.user.findFirst({ where: { active: true, roles: { has: "EXECUTIVE" } }, select: { staffId: true } }),
  ]);
  const isDone = (st?: string) => st === "RATED" || st === "FILED";
  const counts = { all: board.length, none: board.filter((b) => !b.appraisal).length, behind: board.filter((b) => b.appraisal && !isDone(b.appraisal.status)).length, done: board.filter((b) => isDone(b.appraisal?.status)).length };
  const shown = board.filter((b) => filter === "all" || (filter === "none" ? !b.appraisal : filter === "done" ? isDone(b.appraisal?.status) : b.appraisal && !isDone(b.appraisal.status)));
  const link = (o: { fy?: number; s?: Filter }) => {
    const q = new URLSearchParams();
    const f = o.fy ?? fy, s = o.s ?? filter;
    if (f !== now) q.set("fy", String(f));
    if (s !== "all") q.set("s", s);
    return `/appraisals${q.size ? `?${q}` : ""}`;
  };

  return (
    <main className="shell-main">
      <PageHead narrow={!office} title="Appraisals" sum={`Financial year ${fyLabel(fy)} · 1 July to 30 June`} overlap={false}
        action={<div className="seg" role="group" aria-label="Financial year">
          {fy > now - 5 ? <Link className="btn btn-text" href={link({ fy: fy - 1 })}><Icon name="left" small />{fyLabel(fy - 1)}</Link> : null}
          {fy < now ? <Link className="btn btn-text" href={link({ fy: fy + 1 })}>{fyLabel(fy + 1)}<Icon name="right" small /></Link> : null}
        </div>} />
      <div className={`wrap${office ? "" : " narrow"}`}>
        <div className="content under stack" style={office ? { maxWidth: 1080 } : undefined}>
          <section className="card card-pad gap12" aria-label="Your appraisal">
            <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
              <span className="ini ic"><Icon name="award" small /></span>
              <div className="grow" style={{ flex: 1 }}>
                <h2 className="t-row">Your appraisal, {fyLabel(fy)}</h2>
                <p className="t-sup muted">{mine ? `${mine.targets.length} ${mine.targets.length === 1 ? "target" : "targets"}` : "Not started yet"}</p>
              </div>
              {mine ? <AppraisalStatus status={mine.status} /> : null}
            </div>
            {mine ? (
              <Link className="btn btn-filled btn-block" href={`/appraisals/${mine.id}`}>{mine.status === "PLANNING" ? "Write your targets" : mine.status === "TARGETS_AGREED" ? "Open, and score yourself at year end" : "Open your appraisal"}</Link>
            ) : fy === now ? (
              <>
                <p className="t-sup">At the start of the year you write what you will achieve and how it will be measured. Your Head of Unit agrees it. At the end of the year you both score it.</p>
                <form action={startAppraisalAction}><button className="btn btn-filled btn-block">Start your appraisal</button></form>
              </>
            ) : <p className="t-sup muted">No appraisal for that year.</p>}
          </section>

          {team.length ? (
            <section className="card" aria-label="Your team">
              <div className="card-head"><h2 className="t-row">Your team</h2><span className="t-sup muted">You are their appraiser</span></div>
              {team.map(({ staff: s, appraisal: a }) => {
                const body = (
                  <>
                    <span className="ini">{s.firstName[0]}{s.lastName[0]}</span>
                    <span className="grow"><span className="title" style={{ display: "block" }}>{s.firstName} {s.lastName}</span><span className="sub">{s.jobTitle}</span></span>
                    {a ? <AppraisalStatus status={a.status} /> : <span className="pill pill-plain">Not started</span>}
                  </>
                );
                return a ? <Link key={s.id} className="row" href={`/appraisals/${a.id}`}>{body}</Link> : <div key={s.id} className="row">{body}</div>;
              })}
            </section>
          ) : null}

          {office ? (
            <section className="card" aria-label="Whole office">
              <div className="card-head"><h2 className="t-row">Whole office</h2><span className="t-sup muted">{counts.done} of {counts.all} scored</span></div>
              <div className="chips" style={{ padding: "0 16px 12px", flexWrap: "wrap" }}>
                {FILTERS.map(([f, label]) => <Link key={f} className={`chip${filter === f ? " on" : ""}`} href={link({ s: f })}>{label} <span className="n">{counts[f]}</span></Link>)}
              </div>
              <div className="only-phone">
                {shown.map(({ staff: s, appraisal: a }) => {
                  const body = (<><span className="ini">{s.firstName[0]}{s.lastName[0]}</span><span className="grow"><span className="title" style={{ display: "block" }}>{s.firstName} {s.lastName}</span><span className="sub">{s.department.name}</span></span>{a ? <AppraisalStatus status={a.status} /> : <span className="pill pill-plain">Not started</span>}</>);
                  return a ? <Link key={s.id} className="row" href={`/appraisals/${a.id}`}>{body}</Link> : <div key={s.id} className="row">{body}</div>;
                })}
              </div>
              <table className="tbl only-desk">
                <thead><tr><th>Name</th><th>Department</th><th>Appraiser</th><th>Stage</th></tr></thead>
                <tbody>
                  {shown.map(({ staff: s, appraisal: a }) => (
                    <tr key={s.id}>
                      <td>{a ? <Link className="who" href={`/appraisals/${a.id}`}><span className="ini">{s.firstName[0]}{s.lastName[0]}</span>{s.firstName} {s.lastName}</Link> : <span className="who"><span className="ini">{s.firstName[0]}{s.lastName[0]}</span>{s.firstName} {s.lastName}</span>}</td>
                      <td>{s.department.name}</td>
                      <td>{s.supervisor ? `${s.supervisor.firstName} ${s.supervisor.lastName}` : s.id === ps?.staffId ? "Outside the portal" : "Permanent Secretary"}</td>
                      <td>{a ? <AppraisalStatus status={a.status} /> : <span className="pill pill-plain">Not started</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {shown.length === 0 ? <div className="empty"><p className="b">Nobody here</p></div> : null}
              <p className="t-sup muted" style={{ padding: "12px 16px" }}>Stages: {Object.values(STATUS_WORDS).join(" → ")}.</p>
            </section>
          ) : null}
        </div>
      </div>
    </main>
  );
}
