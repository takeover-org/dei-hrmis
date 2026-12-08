import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { outForViewer, OUT_WORDS } from "@/lib/out/service";
import { showShort, showTime, todayYmd, ymdOf } from "@/lib/dates";
import { PageHead } from "@/components/PageHead";
import { Icon } from "@/components/Icon";
import { OutStatus } from "@/components/OutStatus";
import { OutDecision } from "./OutDecision";

export const metadata = { title: "Out of office" };

const DONE: Record<string, string> = { approve: "Approved. They have been told.", return: "Sent back with your note.", cancel: "Withdrawn." };

export default async function OutPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ sent?: string; done?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const user = await requireUser();
  const v = await outForViewer(user, id);
  if (!v) notFound();
  const { r } = v;
  const decider = r.decidedById ? await db.user.findUnique({ where: { id: r.decidedById }, include: { staff: true } }) : null;
  const d1 = ymdOf(r.day), d2 = ymdOf(r.lastDay);
  const msg = sp.sent ? "Sent. You will get an answer here." : sp.done ? DONE[sp.done] : null;
  return (
    <main className="shell-main form">
      <PageHead narrow title={v.isApplicant ? OUT_WORDS[r.kind] : `${r.staff.firstName} ${r.staff.lastName}`} sum={v.isApplicant ? "Your request" : `${OUT_WORDS[r.kind]} · ${r.staff.department.name}`} back={v.isApplicant ? "/out" : "/approvals"} overlap={false} />
      <div className="wrap narrow">
        <div className="content under stack">
          {msg ? <p className="ok-box" role="status">{msg}</p> : null}
          <section className="card card-pad gap12">
            <p style={{ display: "flex", gap: 8, alignItems: "center" }}><OutStatus status={r.status} /><span className="t-sup muted">{OUT_WORDS[r.kind]}</span></p>
            <div className="facts">
              <div><p className="lab">Where</p><p className="val">{r.place}</p></div>
              <div><p className="lab">{d1 === d2 ? "Date" : "Dates"}</p><p className="val">{d1 === d2 ? showShort(d1) : `${showShort(d1)} to ${showShort(d2)}`}</p></div>
              <div><p className="lab">Leaving</p><p className="val">{r.leaveAt}</p></div>
              <div><p className="lab">Back</p><p className="val">{r.backAt}</p></div>
            </div>
            <p className="t-sup"><span className="muted">Why: </span>{r.purpose}</p>
            {r.returnNote ? <p className="t-sup"><span className="muted">Sent back: </span>{r.returnNote}</p> : null}
          </section>
          <section className="card card-pad gap12">
            <h2 className="t-row">Steps</h2>
            <div className="tl">
              <div className="tl-item"><span className="tl-dot done"><Icon name="check" small /></span><div><p className="b">{r.staff.firstName} asked</p><p className="t-sup muted">{showShort(todayYmd(r.submittedAt))}, {showTime(r.submittedAt)}</p></div></div>
              {r.status === "SUBMITTED" ? (
                <div className="tl-item"><span className="tl-dot now"><Icon name="clock" small /></span><div><p className="b">{v.canDecide ? "You decide" : "Head of Unit decides"}</p>{r.staff.supervisor ? <p className="t-sup muted">{r.staff.supervisor.firstName} {r.staff.supervisor.lastName}</p> : null}</div></div>
              ) : (
                <div className="tl-item"><span className="tl-dot done"><Icon name="check" small /></span><div><p className="b">{r.status === "APPROVED" ? "Approved" : r.status === "RETURNED" ? "Sent back" : "Withdrawn"}{decider ? ` by ${decider.staff.firstName} ${decider.staff.lastName}` : ""}</p>{r.decidedAt ? <p className="t-sup muted">{showShort(todayYmd(r.decidedAt))}, {showTime(r.decidedAt)}</p> : null}</div></div>
              )}
            </div>
          </section>
          <OutDecision id={r.id} canDecide={v.canDecide} canCancel={v.canCancel} />
        </div>
      </div>
    </main>
  );
}
