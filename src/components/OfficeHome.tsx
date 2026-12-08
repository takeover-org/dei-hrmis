import Link from "next/link";
import { officeOverview } from "@/lib/dashboard";
import { greeting, showLong, showShort, showTime, todayYmd } from "@/lib/dates";
import { stateWord } from "@/lib/attendance/service";
import type { CurrentUser } from "@/lib/auth/dal";
import { Icon } from "./Icon";

const PILL: Record<string, string> = { leave: "pill-plain", duty: "pill-green", permission: "pill-amber" };

/** HR home (with actions) and the Permanent Secretary's overview (read-only): the whole office today. */
export async function OfficeHome({ user, readOnly }: { user: CurrentUser; readOnly: boolean }) {
  const o = await officeOverview();
  const asAt = showTime(new Date());
  const imp = o.lastImport ? `fingerprints added ${showShort(todayYmd(o.lastImport.at))} at ${showTime(o.lastImport.at)}` : "no fingerprint file added yet";
  return (
    <main className="shell-main">
      <div className="only-phone">
        <div className="flag"><i /><i /><i /></div>
        <header className="band flat">
          <div className="band-top"><div className="who"><span className="plate"><img src="/dei-mark.png" alt="" /></span>Staff Portal</div></div>
          <h1 className="t-title">{greeting()}, {user.firstName}</h1>
          <p className="sum">{showLong(o.today)} · as at {asAt}</p>
        </header>
      </div>
      <div className="wrap">
        <div className="only-desk desk-head"><div className="page-head">
          <div><h1 className="t-page">{greeting()}, {user.firstName}</h1><p className="muted" style={{ marginTop: 4 }}>{showLong(o.today)} · figures as at {asAt} · {imp}</p></div>
          <div className="acts">
            <Link className="btn btn-tonal" href="/leave/new">Apply for leave</Link>
            {!readOnly ? <Link className="btn btn-filled" href="/staff/new"><Icon name="plus" small />Add staff member</Link> : null}
          </div>
        </div></div>

        <div className="content under stack">
          <section className="dtiles" aria-label="Today" style={{ marginBottom: 0 }}>
            <Link className="card dtile" href="/attendance"><span className="lab">In the office</span><span className="num">{o.sum.in} <small>of {o.sum.total}</small></span><span className="foot">See register</span></Link>
            <Link className="card dtile" href="#away"><span className="lab">On leave</span><span className="num">{o.sum.leave}</span><span className="foot">See who</span></Link>
            <Link className="card dtile" href="#away"><span className="lab">Out on official duty</span><span className="num">{o.sum.duty}</span><span className="foot">See where</span></Link>
            <Link className="card dtile" href="/attendance?f=missing"><span className="lab">Not signed in yet</span><span className="num">{o.sum.missing}</span><span className="foot">See who</span></Link>
          </section>

          <div className="cols">
            <div className="stack">
              <section className="card" aria-label={readOnly ? "Things to know" : "Needs your attention"}>
                <div className="card-head"><h2 className="t-h2">{readOnly ? "Things to know" : "Needs your attention"}</h2><span className="t-sup muted">{o.alerts.length} {o.alerts.length === 1 ? "item" : "items"}</span></div>
                {o.alerts.length === 0 ? <p className="t-sup muted" style={{ padding: "4px 16px 16px" }}>Nothing needs attention today.</p> : o.alerts.map((a) => (
                  <Link key={a.title} className="row" href={a.href}>
                    <span className={`ini${a.tone === "warn" ? " warn" : a.tone === "bad" ? " bad" : ""}`}><Icon name={a.icon} small /></span>
                    <span className="grow"><span className="title" style={{ display: "block" }}>{a.title}</span><span className="sub">{a.sub}</span></span>
                    <Icon name="right" className="chev" />
                  </Link>
                ))}
              </section>

              <section className="card" aria-label="By department today">
                <div className="card-head"><h2 className="t-h2">By department today</h2><Link className="t-sup link" href="/attendance">Register</Link></div>
                <div className="only-phone">{o.departments.map((d) => (
                  <div key={d.name} className="row plain"><span className="grow"><span className="title" style={{ display: "block" }}>{d.name}</span><span className="sub">{d.in} in · {d.away} away · {d.missing} not in yet</span></span><span className="t-row">{d.staff}</span></div>
                ))}</div>
                <table className="tbl only-desk">
                  <thead><tr><th>Department</th><th className="num">Staff</th><th className="num">In office</th><th className="num">Away</th><th className="num">Not in yet</th><th>Present</th></tr></thead>
                  <tbody>{o.departments.map((d) => (
                    <tr key={d.name}><td className="b">{d.name}</td><td className="num">{d.staff}</td><td className="num">{d.in}</td><td className="num">{d.away}</td><td className="num">{d.missing}</td>
                      <td><span className="bar" role="img" aria-label={`${d.staff ? Math.round((d.in * 100) / d.staff) : 0}% present`}><i style={{ width: `${d.staff ? Math.round((d.in * 100) / d.staff) : 0}%` }} /></span></td></tr>
                  ))}</tbody>
                </table>
              </section>
            </div>

            <aside className="stack">
              <section className="card" aria-label="Away today" id="away">
                <div className="card-head"><h2 className="t-row">Away today</h2><span className="t-sup muted">{o.away.length}</span></div>
                {o.away.length === 0 ? <p className="t-sup muted" style={{ padding: "4px 16px 16px" }}>Everyone is expected in today.</p> : o.away.slice(0, 8).map((r) => (
                  <div key={r.staffId} className="row plain"><span className="grow"><span className="title" style={{ display: "block" }}>{r.name}</span><span className="sub">{r.department}</span></span><span className={`pill ${PILL[r.state.kind] ?? "pill-plain"}`}>{stateWord(r.state).split(",")[0]}</span></div>
                ))}
                {o.away.length > 8 ? <Link className="row plain" href="/attendance"><span className="grow t-sup link">See all {o.away.length}</span><Icon name="right" className="chev" /></Link> : null}
              </section>

              <section className="card" aria-label="Staff at a glance">
                <div className="card-head"><h2 className="t-row">Staff at a glance</h2></div>
                <div className="tiles" style={{ gridTemplateColumns: "1fr 1fr" }}><div className="tile"><span className="lab">Women</span><span className="num">{o.glance.women}</span></div><div className="tile"><span className="lab">Men</span><span className="num">{o.glance.men}</span></div></div>
                <div className="hr" />
                <div className="tiles" style={{ gridTemplateColumns: "1fr 1fr" }}><div className="tile"><span className="lab">Permanent</span><span className="num">{o.glance.permanent}</span></div><div className="tile"><span className="lab">Contract or other</span><span className="num">{o.glance.contract}</span></div></div>
              </section>

              {o.birthdays.length ? (
                <section className="card" aria-label="Birthdays this week">
                  <div className="card-head"><h2 className="t-row">Birthdays this week</h2></div>
                  {o.birthdays.map((b) => (
                    <div key={b.name} className="row plain"><span className="ini ic"><Icon name="gift" small /></span><span className="grow"><span className="title" style={{ display: "block" }}>{b.name}</span><span className="sub">{b.day === o.today ? "Today" : showShort(b.day)}</span></span></div>
                  ))}
                </section>
              ) : null}
            </aside>
          </div>
        </div>
      </div>
    </main>
  );
}
