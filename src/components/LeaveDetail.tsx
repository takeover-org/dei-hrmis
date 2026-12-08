import { db } from "@/lib/db";
import { showShort, showTime, showRange, todayYmd, ymdOf } from "@/lib/dates";
import { alsoAway, balances, requestForViewer } from "@/lib/leave/service";
import type { CurrentUser } from "@/lib/auth/dal";
import { Icon } from "./Icon";
import { LeaveStatus } from "./LeaveStatus";
import { DecisionBar } from "./DecisionBar";

type Viewed = NonNullable<Awaited<ReturnType<typeof requestForViewer>>>;

/** One leave request: facts, who else is away, the steps, and the one action this person can take. */
export async function LeaveDetail({ user, v, back }: { user: CurrentUser; v: Viewed; back: string }) {
  const { r } = v;
  const [bal, away, recommender, decider] = await Promise.all([
    balances(r.staffId, Number(ymdOf(r.firstDay).slice(0, 4))),
    alsoAway(r.staffId, r.staff.departmentId, r.firstDay, r.lastDay),
    r.recommendedById ? db.user.findUnique({ where: { id: r.recommendedById }, include: { staff: true } }) : null,
    r.decidedById ? db.user.findUnique({ where: { id: r.decidedById }, include: { staff: true } }) : null,
  ]);
  const b = bal.find((x) => x.typeCode === r.typeCode);
  const name = (u: typeof recommender) => (u ? `${u.staff.firstName} ${u.staff.lastName}` : "");
  const when = (d: Date | null) => (d ? `${showShort(todayYmd(d))}, ${showTime(d)}` : ""); // Kampala date and time of an instant

  const steps: { done: boolean; now: boolean; title: string; sub: string }[] = [
    { done: true, now: false, title: `${r.staff.firstName} applied`, sub: when(r.submittedAt) },
  ];
  if (r.status === "CANCELLED") steps.push({ done: true, now: false, title: "Withdrawn", sub: r.cancelReason ?? "" });
  else if (r.status === "RETURNED") steps.push({ done: true, now: false, title: `Sent back by ${name(decider)}`, sub: r.returnNote ?? "" });
  else {
    if (r.recommendedById) steps.push({ done: true, now: false, title: `${name(recommender)} recommended`, sub: when(r.recommendedAt) });
    else if (r.status === "SUBMITTED") steps.push({ done: false, now: true, title: v.canRecommend ? "You recommend it" : "Head of Unit recommends", sub: r.staff.supervisor ? `${r.staff.supervisor.firstName} ${r.staff.supervisor.lastName}` : "" });
    if (r.status === "APPROVED") steps.push({ done: true, now: false, title: `Approved by ${name(decider)}`, sub: when(r.decidedAt) });
    else steps.push({ done: false, now: r.status === "RECOMMENDED", title: v.canApprove ? "You approve it" : "HR office approves", sub: "Finance and Administration" });
  }

  return (
    <div className="stack">
      <section className="card card-pad gap12">
        <p style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <LeaveStatus status={r.status} /> <span className="t-sup muted">{r.type.name} leave · {r.workingDays} working {r.workingDays === 1 ? "day" : "days"}</span>
        </p>
        <div className="facts">
          <div><p className="lab">First day off</p><p className="val">{showShort(ymdOf(r.firstDay))}</p></div>
          <div><p className="lab">Back at work</p><p className="val">{showShort(ymdOf(r.returnDay))}</p></div>
          {b?.left != null && r.typeCode !== "SICK" ? <div><p className="lab">{r.status === "APPROVED" || r.status === "SUBMITTED" || r.status === "RECOMMENDED" ? "Left after this" : "Left now"}</p><p className="val">{b.left} of {b.entitlement} days</p></div> : null}
          <div><p className="lab">Covered by</p><p className="val">{r.cover ? `${r.cover.firstName} ${r.cover.lastName}` : "Not given"}</p></div>
        </div>
        {r.note ? <p className="t-sup"><span className="muted">Note: </span>{r.note}</p> : null}
      </section>

      {!v.isApplicant && away.length ? (
        <section className="card card-pad" style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
          <span className="ini warn"><Icon name="users" small /></span>
          <div className="gap8"><p className="b">Also away in {r.staff.department.name}</p>
            {away.map((a) => <p key={a.id} className="t-sup muted">{a.staff.firstName} {a.staff.lastName}, {a.type.name.toLowerCase()} leave, {showRange(ymdOf(a.firstDay), ymdOf(a.lastDay))}</p>)}
          </div>
        </section>
      ) : null}

      <section className="card card-pad gap12">
        <h2 className="t-row">Steps</h2>
        <div className="tl">
          {steps.map((s, i) => (
            <div key={i} className="tl-item">
              <span className={`tl-dot${s.done ? " done" : s.now ? " now" : ""}`}><Icon name={s.done ? "check" : s.now ? "clock" : "approve"} small /></span>
              <div><p className="b">{s.title}</p>{s.sub ? <p className="t-sup muted">{s.sub}</p> : null}</div>
            </div>
          ))}
        </div>
      </section>

      <DecisionBar id={r.id} back={back} canRecommend={v.canRecommend} canApprove={v.canApprove} canCancel={v.canCancel} viewerIsHr={user.roles.includes("HR")} />
    </div>
  );
}
