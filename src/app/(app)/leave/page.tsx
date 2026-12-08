import Link from "next/link";
import { requireUser } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { balances } from "@/lib/leave/service";
import { showRange, todayYmd, ymdOf } from "@/lib/dates";
import { PageHead } from "@/components/PageHead";
import { Icon } from "@/components/Icon";
import { LeaveStatus } from "@/components/LeaveStatus";

export const metadata = { title: "My leave" };

export default async function MyLeave() {
  const u = await requireUser();
  const year = todayYmd().slice(0, 4);
  const [bal, reqs] = await Promise.all([
    balances(u.staffId),
    db.leaveRequest.findMany({ where: { staffId: u.staffId }, include: { type: true }, orderBy: { firstDay: "desc" }, take: 50 }),
  ]);
  const shown = bal.filter((b) => b.entitlement !== null || b.taken > 0);
  return (
    <main className="shell-main">
      <PageHead narrow title="My leave" sum={`Your leave for ${year}`} overlap={false}
        action={<Link className="btn btn-filled" href="/leave/new"><Icon name="plus" small />Apply for leave</Link>} />
      <div className="wrap narrow">
        <div className="content under stack">
          <Link className="btn btn-filled btn-block only-phone" href="/leave/new">Apply for leave</Link>
          <section className="card" aria-label="Balances">
            <div className="card-head"><h2 className="t-row">Days in {year}</h2></div>
            {shown.map((b) => (
              <div key={b.typeCode} className="row plain">
                <span className="grow"><span className="title" style={{ display: "block" }}>{b.name}</span>
                  <span className="sub">{b.entitlement !== null ? `${b.taken} taken of ${b.entitlement}` : `${b.taken} taken`}</span></span>
                {b.left !== null && b.typeCode !== "SICK" ? <span className="t-row">{b.left} left</span> : null}
              </div>
            ))}
          </section>
          <section className="card" aria-label="Requests">
            <div className="card-head"><h2 className="t-row">Requests</h2></div>
            {reqs.length === 0 ? (
              <div className="empty"><span className="ring"><Icon name="calendar" /></span><p className="b">No leave requests yet</p><p className="t-sup muted">Your requests and their answers will show here.</p></div>
            ) : reqs.map((r) => (
              <Link key={r.id} className="row" href={`/leave/${r.id}`}>
                <span className="ini"><Icon name="calendar" small /></span>
                <span className="grow"><span className="title" style={{ display: "block" }}>{r.type.name} leave</span><span className="sub">{showRange(ymdOf(r.firstDay), ymdOf(r.lastDay))} · {r.workingDays} {r.workingDays === 1 ? "day" : "days"}</span></span>
                <LeaveStatus status={r.status} mine />
              </Link>
            ))}
          </section>
        </div>
      </div>
    </main>
  );
}
