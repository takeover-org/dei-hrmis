import Link from "next/link";
import { requireUser } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { showRange, showShort, ymdOf } from "@/lib/dates";
import { OUT_WORDS } from "@/lib/out/service";
import { PageHead } from "@/components/PageHead";
import { Icon } from "@/components/Icon";
import { OutStatus } from "@/components/OutStatus";

export const metadata = { title: "Out of office" };

export default async function OutList() {
  const u = await requireUser();
  const reqs = await db.outOfOfficeRequest.findMany({ where: { staffId: u.staffId }, orderBy: { day: "desc" }, take: 50 });
  return (
    <main className="shell-main">
      <PageHead narrow title="Out of office" sum="Ask before you go, so the register shows where you are" overlap={false}
        action={<Link className="btn btn-filled" href="/out/new"><Icon name="plus" small />Leave the office</Link>} />
      <div className="wrap narrow">
        <div className="content under stack">
          <Link className="btn btn-filled btn-block only-phone" href="/out/new">Leave the office</Link>
          <section className="card" aria-label="Your requests">
            <div className="card-head"><h2 className="t-row">Your requests</h2></div>
            {reqs.length === 0 ? (
              <div className="empty"><span className="ring"><Icon name="out" /></span><p className="b">No requests yet</p><p className="t-sup muted">Ask here for short permission or for field duty.</p></div>
            ) : reqs.map((r) => {
              const d1 = ymdOf(r.day), d2 = ymdOf(r.lastDay);
              return (
                <Link key={r.id} className="row" href={`/out/${r.id}`}>
                  <span className="ini"><Icon name={r.kind === "FIELD_DUTY" ? "pin" : "clock"} small /></span>
                  <span className="grow"><span className="title" style={{ display: "block" }}>{OUT_WORDS[r.kind]}, {r.place}</span>
                    <span className="sub">{d1 === d2 ? showShort(d1) : showRange(d1, d2)} · {r.leaveAt} to {r.backAt}</span></span>
                  <OutStatus status={r.status} />
                </Link>
              );
            })}
          </section>
        </div>
      </div>
    </main>
  );
}
