import { requireRole } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { showShort, showTime, todayYmd } from "@/lib/dates";
import { PageHead } from "@/components/PageHead";
import { ImportForm } from "./ImportForm";

export const metadata = { title: "Add fingerprint file" };

export default async function ImportPage() {
  await requireRole("HR");
  const recent = await db.attendanceImport.findMany({ orderBy: { createdAt: "desc" }, take: 5 });
  return (
    <main className="shell-main">
      <PageHead narrow title="Add fingerprint file" sum="Sign-ins from the fingerprint machine" back="/attendance" overlap={false} />
      <div className="wrap narrow">
        <div className="content under stack">
          <ImportForm />
          <section className="card card-pad gap8">
            <h2 className="t-row">How to get the file</h2>
            <p className="t-sup">On the fingerprint machine, put in a USB flash drive and download the attendance records (press M/OK and look for USB Manager, then Download). Add the file it saves, 1_attlog.dat, here. A CSV export from the machine&apos;s computer program also works. Adding the same days again is safe: the earliest sign-in and the latest sign-out are kept.</p>
            <p className="t-sup muted">Each person is matched by their number on the machine. If someone is not matched, put their machine number in their staff record.</p>
          </section>
          {recent.length ? (
            <section className="card" aria-label="Files added">
              <div className="card-head"><h2 className="t-row">Files added</h2></div>
              {recent.map((i) => (
                <div key={i.id} className="row plain">
                  <span className="grow"><span className="title" style={{ display: "block" }}>{i.fileName}</span><span className="sub">{showShort(todayYmd(i.createdAt))}, {showTime(i.createdAt)} · {i.rowsMatched} days matched</span></span>
                  {(i.unmatched as string[]).length ? <span className="pill pill-amber">{(i.unmatched as string[]).length} not matched</span> : <span className="pill pill-green">All matched</span>}
                </div>
              ))}
            </section>
          ) : null}
        </div>
      </div>
    </main>
  );
}
