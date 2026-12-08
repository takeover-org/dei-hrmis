import { requireUser } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { PageHead } from "@/components/PageHead";
import { showFull, todayYmd, ymdOf } from "@/lib/dates";
import { signOut } from "@/app/sign-in/actions";
import { needsTwoStep } from "@/lib/auth/twostep";

export const metadata = { title: "Me" };

const ROLE_WORDS: Record<string, string> = {
  STAFF: "Staff", HEAD_OF_UNIT: "Head of Unit", HR: "HR office", EXECUTIVE: "Permanent Secretary", ADMIN: "System administrator",
};

export default async function MePage() {
  const u = await requireUser();
  const [s, acct] = await Promise.all([
    db.staff.findUniqueOrThrow({ where: { id: u.staffId }, include: { department: true, unit: true, supervisor: true } }),
    db.user.findUniqueOrThrow({ where: { id: u.userId }, select: { totpEnabledAt: true, _count: { select: { recoveryCodes: { where: { usedAt: null } } } } } }),
  ]);
  return (
    <main className="shell-main">
      <PageHead narrow title={`${s.firstName} ${s.lastName}`} sum={`${s.jobTitle} · ${s.department.name}`} />
      <div className="wrap narrow">
        <div className="content stack">
          <section className="card card-pad">
            <div className="facts">
              <div><p className="lab">Staff number</p><p className="val">{s.staffNo}</p></div>
              <div><p className="lab">Salary scale</p><p className="val">{s.salaryScale}</p></div>
              <div><p className="lab">Department</p><p className="val">{s.department.name}</p></div>
              <div><p className="lab">Unit</p><p className="val">{s.unit?.name ?? "None"}</p></div>
              <div><p className="lab">Reports to</p><p className="val">{s.supervisor ? `${s.supervisor.firstName} ${s.supervisor.lastName}` : "None"}</p></div>
              <div><p className="lab">Joined</p><p className="val">{showFull(ymdOf(s.dateJoined))}</p></div>
            </div>
          </section>
          <section className="card card-pad gap8">
            <p className="t-sup muted">Your roles in the portal</p>
            <p className="b">{u.roles.map((r) => ROLE_WORDS[r]).join(" · ")}</p>
            <p className="t-sup muted">Something wrong in your record? Tell the HR office.</p>
          </section>
          {needsTwoStep(u.roles) && acct.totpEnabledAt ? (
            <section className="card card-pad gap8">
              <p className="t-sup muted">Two-step sign-in</p>
              <p className="b">On since {showFull(todayYmd(acct.totpEnabledAt))}</p>
              <p className="t-sup muted">{acct._count.recoveryCodes} recovery {acct._count.recoveryCodes === 1 ? "code" : "codes"} left. New phone or lost phone? Ask another HR officer or the system administrator to reset it.</p>
            </section>
          ) : null}
          <form action={signOut}>
            <button className="btn btn-tonal btn-block">Sign out</button>
          </form>
        </div>
      </div>
    </main>
  );
}
