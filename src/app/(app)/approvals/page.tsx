import Link from "next/link";
import { requireRole, hasRole } from "@/lib/auth/dal";
import { requestForViewer, waitingFor } from "@/lib/leave/service";
import { showRange, showShort, showTime, ymdOf } from "@/lib/dates";
import { outWaitingFor, OUT_WORDS } from "@/lib/out/service";
import { appraisalsWaitingFor } from "@/lib/appraisal/service";
import { fyLabel } from "@/lib/appraisal/rules";
import { PageHead } from "@/components/PageHead";
import { Icon } from "@/components/Icon";
import { LeaveDetail } from "@/components/LeaveDetail";

export const metadata = { title: "Approvals" };

const DONE: Record<string, string> = {
  recommend: "Recommended. It has gone to the HR office.",
  approve: "Approved. The staff member has been told.",
  return: "Sent back with your note.",
};

export default async function Approvals({ searchParams }: { searchParams: Promise<{ open?: string; done?: string }> }) {
  const user = await requireRole("HEAD_OF_UNIT", "HR", "EXECUTIVE");
  const sp = await searchParams;
  const [{ team, hr }, outs, apps] = await Promise.all([waitingFor(user), outWaitingFor(user), appraisalsWaitingFor(user)]);
  const rows = [...team, ...hr];
  const open = sp.open ? await requestForViewer(user, sp.open) : null;
  const isHr = hasRole(user, "HR");
  const asAt = showTime(new Date());

  return (
    <main className="shell-main">
      <PageHead title="Approvals" sum={`${rows.length + outs.length + apps.length} waiting for you · as at ${asAt}`} overlap={false} />
      <div className="wrap">
        <div className="content under">
          {sp.done && DONE[sp.done] ? <p className="ok-box" role="status" style={{ marginBottom: 14 }}>{DONE[sp.done]}</p> : null}
          <div className={open ? "split" : undefined} style={open ? undefined : { maxWidth: 960 }}>
            <div className="stack">
            <section className="card" aria-label="Leave waiting for you">
              <div className="card-head"><h2 className="t-row">Leave</h2><span className="t-sup muted">{rows.length}</span></div>
              {rows.length === 0 ? (
                <div className="empty"><span className="ring"><Icon name="check" /></span><p className="b">No leave is waiting for you</p><p className="t-sup muted">New requests from your team{isHr ? " and those recommended to the HR office" : ""} will show here.</p></div>
              ) : (
                <>
                  <div className="only-phone">
                    {rows.map((r) => (
                      <Link key={r.id} className="row" href={`/leave/${r.id}`}>
                        <span className="ini">{r.staff.firstName[0]}{r.staff.lastName[0]}</span>
                        <span className="grow"><span className="title" style={{ display: "block" }}>{r.staff.firstName} {r.staff.lastName}</span><span className="sub">{r.type.name} · {showRange(ymdOf(r.firstDay), ymdOf(r.lastDay))} · {r.workingDays} {r.workingDays === 1 ? "day" : "days"}</span></span>
                        <Icon name="right" className="chev" />
                      </Link>
                    ))}
                  </div>
                  <table className="tbl only-desk">
                    <thead><tr><th>Name</th><th>Type</th><th>Dates</th><th className="num">Days</th><th>Department</th><th>Waiting for</th></tr></thead>
                    <tbody>
                      {rows.map((r) => (
                        <tr key={r.id} className={open?.r.id === r.id ? "sel" : undefined}>
                          <td><Link className="who" href={`/approvals?open=${r.id}`}><span className="ini">{r.staff.firstName[0]}{r.staff.lastName[0]}</span>{r.staff.firstName} {r.staff.lastName}</Link></td>
                          <td>{r.type.name}</td>
                          <td>{showRange(ymdOf(r.firstDay), ymdOf(r.lastDay))}</td>
                          <td className="num">{r.workingDays}</td>
                          <td>{r.staff.department.name}</td>
                          <td>{r.status === "SUBMITTED" ? "Your recommendation" : "HR approval"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}
            </section>
            {outs.length ? (
              <section className="card" aria-label="Out of office waiting for you">
                <div className="card-head"><h2 className="t-row">Out of office</h2><span className="t-sup muted">{outs.length}</span></div>
                {outs.map((o) => (
                  <Link key={o.id} className="row" href={`/out/${o.id}`}>
                    <span className="ini">{o.staff.firstName[0]}{o.staff.lastName[0]}</span>
                    <span className="grow"><span className="title" style={{ display: "block" }}>{o.staff.firstName} {o.staff.lastName}</span><span className="sub">{OUT_WORDS[o.kind]} · {showShort(ymdOf(o.day))} · {o.leaveAt} to {o.backAt} · {o.place}</span></span>
                    <Icon name="right" className="chev" />
                  </Link>
                ))}
              </section>
            ) : null}
            {apps.length ? (
              <section className="card" aria-label="Appraisals waiting for you">
                <div className="card-head"><h2 className="t-row">Appraisals</h2><span className="t-sup muted">{apps.length}</span></div>
                {apps.map((a) => (
                  <Link key={a.id} className="row" href={`/appraisals/${a.id}`}>
                    <span className="ini">{a.staff.firstName[0]}{a.staff.lastName[0]}</span>
                    <span className="grow"><span className="title" style={{ display: "block" }}>{a.staff.firstName} {a.staff.lastName}</span><span className="sub">{a.status === "TARGETS_SENT" ? "Targets to agree" : a.status === "SELF_DONE" ? "Scores to give" : "Ready to file"} · {fyLabel(a.fyStart)} · {a.staff.department.name}</span></span>
                    <Icon name="right" className="chev" />
                  </Link>
                ))}
              </section>
            ) : null}
            </div>

            {open ? (
              <aside className="card panel only-desk" aria-label={`${open.r.staff.firstName} ${open.r.staff.lastName}`}>
                <div className="panel-top">
                  <div className="panel-id">
                    <span className="ini">{open.r.staff.firstName[0]}{open.r.staff.lastName[0]}</span>
                    <div><h2 className="t-h2">{open.r.staff.firstName} {open.r.staff.lastName}</h2><p className="t-sup muted">{open.r.staff.jobTitle} · {open.r.staff.department.name}</p></div>
                    <Link className="round light panel-x" href="/approvals" aria-label="Close"><Icon name="x" /></Link>
                  </div>
                </div>
                <div style={{ padding: "0 20px 20px" }}>
                  <LeaveDetail user={user} v={open} back="/approvals" />
                </div>
              </aside>
            ) : null}
          </div>
        </div>
      </div>
    </main>
  );
}
