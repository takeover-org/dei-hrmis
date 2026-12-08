import Link from "next/link";
import { requireUser, hasRole } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { balances, waitingFor } from "@/lib/leave/service";
import { dateOf, greeting, showLong, showRange, showTime, todayYmd, ymdOf } from "@/lib/dates";
import { OfficeHome } from "@/components/OfficeHome";
import { Icon } from "@/components/Icon";
import { LeaveStatus } from "@/components/LeaveStatus";

export const metadata = { title: "Home" };

export default async function Home() {
  const u = await requireUser();
  if (hasRole(u, "HR", "EXECUTIVE")) return <OfficeHome user={u} readOnly={!hasRole(u, "HR")} />;
  const today = todayYmd();
  const [opens, rec, bal, mine, waiting] = await Promise.all([
    db.setting.findUnique({ where: { key: "office.opensAt" } }).then((s) => (typeof s?.value === "string" ? s.value : "08:00")),
    db.attendanceRecord.findUnique({ where: { staffId_day: { staffId: u.staffId, day: dateOf(today) } } }),
    balances(u.staffId),
    db.leaveRequest.findMany({ where: { staffId: u.staffId }, include: { type: true }, orderBy: { submittedAt: "desc" }, take: 3 }),
    waitingFor(u),
  ]);
  const annual = bal.find((b) => b.typeCode === "ANNUAL");
  const special = bal.find((b) => b.typeCode === "SPECIAL");
  const sick = bal.find((b) => b.typeCode === "SICK");
  const waitingCount = waiting.team.length + waiting.hr.length;
  const decDeadline = today.slice(5) >= "11-15" && today.slice(5) <= "12-15" && (annual?.left ?? 0) > 0;

  return (
    <main className="shell-main">
      <div className="only-phone">
        <div className="flag"><i /><i /><i /></div>
        <header className="band">
          <div className="band-top">
            <div className="who"><span className="plate"><img src="/dei-mark.png" alt="" /></span>Staff Portal</div>
          </div>
          <h1 className="t-title">{greeting()}, {u.firstName}</h1>
          <p className="sum">{showLong(today)}</p>
        </header>
      </div>
      <div className="wrap">
        <div className="only-desk desk-head"><div className="page-head"><div><h1 className="t-page">{greeting()}, {u.firstName}</h1><p className="muted" style={{ marginTop: 4 }}>{showLong(today)} · {u.jobTitle}, {u.departmentName}</p></div>
          <div className="acts"><Link className="btn btn-filled" href="/leave/new"><Icon name="plus" small />Apply for leave</Link></div></div></div>

        <div className="content stack" style={{ maxWidth: 720 }}>
          {waitingCount > 0 && hasRole(u, "HEAD_OF_UNIT", "HR") ? (
            <Link href="/approvals" className="card card-pad" style={{ display: "flex", gap: 12, alignItems: "center" }}>
              <span className="ini warn"><Icon name="approve" small /></span>
              <span style={{ flex: 1 }}><span className="t-row" style={{ display: "block" }}>{waitingCount} waiting for you</span><span className="t-sup muted">Leave requests to {hasRole(u, "HR") ? "approve" : "recommend"}</span></span>
              <Icon name="right" className="muted" />
            </Link>
          ) : null}

          <section className="card card-pad" aria-label="Today" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
            {rec?.firstIn ? (
              <><div className="gap8"><p className="t-row">Signed in at {showTime(rec.firstIn)}</p><p className="t-sup muted">Fingerprint{rec.lastOut ? `, signed out at ${showTime(rec.lastOut)}` : ""}</p></div>
              <span className={`pill ${showTime(rec.firstIn).padStart(5, "0") > opens ? "pill-amber" : "pill-green"}`}>{showTime(rec.firstIn).padStart(5, "0") > opens ? "Late" : "On time"}</span></>
            ) : (
              <div className="gap8"><p className="t-row">No fingerprint sign-in yet today</p><p className="t-sup muted">It shows here once the HR office adds the machine&apos;s file.</p></div>
            )}
          </section>

          <section className="card card-pad only-phone" aria-label="Quick actions">
            <div className="ra-row">
              <Link className="ra" href="/leave/new"><span className="c main"><Icon name="calendar" /></span>Apply for leave</Link>
              <Link className="ra" href="/out/new"><span className="c"><Icon name="out" /></span>Leave the office</Link>
              <Link className="ra" href="/leave"><span className="c"><Icon name="clock" /></span>My leave</Link>
            </div>
          </section>

          <section className="card" aria-label="Leave left this year">
            <div className="card-head"><h2 className="t-row">Leave left in {today.slice(0, 4)}</h2><Link className="t-sup link" href="/leave">Details</Link></div>
            <div className="tiles">
              <div className="tile"><span className="lab">Annual</span><span className="num">{annual?.left ?? 0} <small>days</small></span></div>
              <div className="tile"><span className="lab">Special</span><span className="num">{special?.left ?? 0} <small>days</small></span></div>
              <div className="tile"><span className="lab">Sick taken</span><span className="num">{sick?.taken ?? 0} <small>days</small></span></div>
            </div>
          </section>

          <section className="card" aria-label="Your requests">
            <div className="card-head"><h2 className="t-row">Your requests</h2>{mine.length ? <Link className="t-sup link" href="/leave">See all</Link> : null}</div>
            {mine.length === 0 ? (
              <p className="t-sup muted" style={{ padding: "4px 16px 16px" }}>No requests yet. When you apply for leave it shows here.</p>
            ) : (
              mine.map((r) => (
                <Link key={r.id} className="row" href={`/leave/${r.id}`}>
                  <span className="ini"><Icon name="calendar" small /></span>
                  <span className="grow"><span className="title" style={{ display: "block" }}>{r.type.name} leave</span><span className="sub">{showRange(ymdOf(r.firstDay), ymdOf(r.lastDay))} · {r.workingDays} {r.workingDays === 1 ? "day" : "days"}</span></span>
                  <LeaveStatus status={r.status} mine />
                </Link>
              ))
            )}
          </section>

          {decDeadline ? (
            <section className="card card-pad" aria-label="Reminder" style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
              <span className="ini warn"><Icon name="alert" small /></span>
              <div className="gap8" style={{ flex: 1 }}>
                <p className="b">{annual!.left} annual leave days end on 31 December</p>
                <p className="t-sup muted">Take them, or ask the HR office to carry them into {Number(today.slice(0, 4)) + 1} by 15 December.</p>
              </div>
            </section>
          ) : null}
        </div>
      </div>
    </main>
  );
}
