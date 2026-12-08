import Link from "next/link";
import { requireRole, hasRole } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { addDays, isYmd, showLong, showShort, showTime, todayYmd } from "@/lib/dates";
import { register, summarise, stateWord, lastImport, type RegisterRow } from "@/lib/attendance/service";
import { PageHead } from "@/components/PageHead";
import { Icon } from "@/components/Icon";
import { confirmAction } from "./actions";

export const metadata = { title: "Attendance" };

const PILL: Record<string, string> = { ontime: "pill-green", late: "pill-amber", leave: "pill-plain", duty: "pill-green", permission: "pill-amber", missing: "pill-red", off: "pill-plain" };

export default async function Attendance({ searchParams }: { searchParams: Promise<{ day?: string; f?: string; dept?: string }> }) {
  const user = await requireRole("HR", "EXECUTIVE", "HEAD_OF_UNIT");
  const sp = await searchParams;
  const today = todayYmd();
  const day = sp.day && isYmd(sp.day) && sp.day <= today ? sp.day : today;
  const wholeOffice = hasRole(user, "HR", "EXECUTIVE");
  const departments = wholeOffice ? await db.department.findMany({ where: { archivedAt: null }, orderBy: { name: "asc" } }) : [];
  const dept = departments.find((d) => d.id === sp.dept);
  const all = await register(day, wholeOffice ? { departmentId: dept?.id } : { supervisedBy: user.staffId });
  const sum = summarise(all);
  const f = sp.f === "late" || sp.f === "missing" ? sp.f : "all";
  const rows = all.filter((r) => f === "all" || r.state.kind === f);
  const imp = await lastImport();
  const teamUnconfirmed = !wholeOffice || hasRole(user, "HEAD_OF_UNIT") ? all.filter((r) => r.supervisorId === user.staffId && !r.confirmed).length : 0;
  const q = (p: Record<string, string | undefined>) => {
    const s = new URLSearchParams(Object.entries({ day: day === today ? undefined : day, f: f === "all" ? undefined : f, dept: dept?.id, ...p }).filter(([, v]) => v) as [string, string][]);
    return `/attendance${s.size ? `?${s}` : ""}`;
  };
  const sumLine = `${day === today ? "Today, " : ""}${showLong(day)} · ${imp ? `fingerprint file added ${showShort(todayYmd(imp.at))} at ${showTime(imp.at)}` : "no fingerprint file added yet"}`;

  return (
    <main className="shell-main">
      <PageHead title="Attendance" sum={sumLine} overlap={false}
        action={<>
          {hasRole(user, "HR") ? <Link className="btn btn-tonal" href="/attendance/import"><Icon name="upload" small />Add fingerprint file</Link> : null}
          {wholeOffice ? <a className="btn btn-filled" href={`/attendance/report?month=${addDays(day.slice(0, 7) + "-01", -1).slice(0, 7)}`}><Icon name="download" small />Last month&apos;s report</a> : null}
        </>} />
      <div className="wrap">
        <div className="content under stack">
          <div className="only-phone" style={{ display: "flex", gap: 8 }}>
            {hasRole(user, "HR") ? <Link className="btn btn-tonal" style={{ flex: 1 }} href="/attendance/import">Add fingerprint file</Link> : null}
          </div>

          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <Link className="round light" href={q({ day: addDays(day, -1) })} aria-label="Previous day"><Icon name="left" /></Link>
            <span className="b" style={{ minWidth: 110, textAlign: "center" }}>{day === today ? "Today" : showShort(day)}</span>
            {day < today ? <Link className="round light" href={q({ day: addDays(day, 1) })} aria-label="Next day"><Icon name="right" /></Link> : <span style={{ width: 44 }} />}
          </div>

          <section className="dtiles" aria-label="The day in numbers" style={{ marginBottom: 0 }}>
            <div className="card dtile"><span className="lab">Signed in</span><span className="num">{sum.in} <small>of {sum.total}</small></span></div>
            <div className="card dtile"><span className="lab">Came late</span><span className="num">{sum.late}</span></div>
            <div className="card dtile"><span className="lab">On leave or field duty</span><span className="num">{sum.leave + sum.duty}</span></div>
            <div className="card dtile"><span className="lab">Not signed in</span><span className="num">{sum.missing}</span></div>
          </section>

          {teamUnconfirmed > 0 ? (
            <form action={confirmAction} className="card card-pad" style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
              <input type="hidden" name="day" value={day} />
              <span style={{ flex: 1, minWidth: 200 }}><span className="b" style={{ display: "block" }}>Confirm your team&apos;s register</span><span className="t-sup muted">{teamUnconfirmed} {teamUnconfirmed === 1 ? "person" : "people"} not yet confirmed for {day === today ? "today" : showShort(day)}</span></span>
              <button className="btn btn-tonal">Confirm register</button>
            </form>
          ) : null}

          <section className="card" aria-label="Register">
            <div className="toolbar" style={{ flexWrap: "wrap" }}>
              <div className="left" style={{ flexWrap: "wrap" }}>
                {wholeOffice ? (
                  <form action="/attendance" className="sel-box" style={{ padding: 0 }}>
                    {day !== today ? <input type="hidden" name="day" value={day} /> : null}
                    <label className="sr-only" htmlFor="dept">Department</label>
                    <select id="dept" name="dept" defaultValue={dept?.id ?? ""} className="sel-box" style={{ border: 0 }} aria-label="Department">
                      <option value="">All departments</option>
                      {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                    </select>
                    <button className="btn btn-text" style={{ height: 40 }}>Show</button>
                  </form>
                ) : null}
                <div className="chips">
                  <Link className={`chip${f === "all" ? " on" : ""}`} href={q({ f: undefined })}>Everyone <span className="n">{all.length}</span></Link>
                  <Link className={`chip${f === "late" ? " on" : ""}`} href={q({ f: "late" })}>Late <span className="n">{sum.late}</span></Link>
                  <Link className={`chip${f === "missing" ? " on" : ""}`} href={q({ f: "missing" })}>Not in <span className="n">{sum.missing}</span></Link>
                </div>
              </div>
            </div>
            {rows.length === 0 ? <div className="empty"><span className="ring"><Icon name="check" /></span><p className="b">No one here</p><p className="t-sup muted">Nobody matches this filter.</p></div> : (
              <>
                <div className="only-phone">{rows.map((r) => <PhoneRow key={r.staffId} r={r} />)}</div>
                <table className="tbl only-desk">
                  <thead><tr><th>Name</th><th>Department</th><th>Signed in</th><th>Signed out</th><th>Today</th><th>Confirmed by Head of Unit</th></tr></thead>
                  <tbody>{rows.map((r) => (
                    <tr key={r.staffId}>
                      <td><span className="who"><span className="ini">{r.initials}</span>{r.name}</span></td>
                      <td>{r.department}</td>
                      <td className={"firstIn" in r.state && r.state.firstIn ? undefined : "muted"}>{"firstIn" in r.state && r.state.firstIn ? r.state.firstIn : "None"}</td>
                      <td className={"lastOut" in r.state && r.state.lastOut ? undefined : "muted"}>{"lastOut" in r.state && r.state.lastOut ? r.state.lastOut : day === today ? "Not yet" : "None"}</td>
                      <td><span className={`pill ${PILL[r.state.kind]}`}>{stateWord(r.state)}</span></td>
                      <td className={r.confirmed ? undefined : "muted"}>{r.confirmed ? "Yes" : "Waiting"}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}

function PhoneRow({ r }: { r: RegisterRow }) {
  const t = "firstIn" in r.state && r.state.firstIn ? `In ${r.state.firstIn}${"lastOut" in r.state && r.state.lastOut ? ` · out ${r.state.lastOut}` : ""}` : r.department;
  return (
    <div className="row">
      <span className="ini">{r.initials}</span>
      <span className="grow"><span className="title" style={{ display: "block" }}>{r.name}</span><span className="sub">{t}</span></span>
      <span className={`pill ${PILL[r.state.kind]}`}>{stateWord(r.state)}</span>
    </div>
  );
}
