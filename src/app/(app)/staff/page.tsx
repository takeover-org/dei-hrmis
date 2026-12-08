import Link from "next/link";
import { requireRole, hasRole } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { showFull, todayYmd, addDays, dateOf, ymdOf } from "@/lib/dates";
import { balances } from "@/lib/leave/service";
import { REQUIRED_DOCUMENTS } from "@/lib/staff/files";
import { PageHead } from "@/components/PageHead";
import { Icon } from "@/components/Icon";
import { LeaveStatus } from "@/components/LeaveStatus";
import { FileTools, PersonTools } from "./PanelTools";
import { needsTwoStep } from "@/lib/auth/twostep";
import type { Prisma } from "@/generated/prisma/client";

export const metadata = { title: "Staff" };

const TERMS: Record<string, string> = { PERMANENT: "Permanent", CONTRACT: "Contract", PROBATION: "Probation", TEMPORARY: "Temporary" };
const STATUS: Record<string, string> = { SERVING: "Serving", RETIRED: "Retired", RESIGNED: "Resigned", DISMISSED: "Dismissed", TRANSFERRED: "Transferred", CONTRACT_ENDED: "Contract ended", DECEASED: "Deceased" };
const PAGE = 15;

export default async function StaffPage({ searchParams }: { searchParams: Promise<{ q?: string; dept?: string; filter?: string; open?: string; tab?: string; page?: string }> }) {
  const user = await requireRole("HR", "EXECUTIVE");
  const sp = await searchParams;
  const isHr = hasRole(user, "HR");
  const today = todayYmd();
  const filter = ["contract", "left", "missing"].includes(sp.filter ?? "") ? sp.filter! : "serving";
  const q = (sp.q ?? "").trim().slice(0, 60);
  const departments = await db.department.findMany({ where: { archivedAt: null }, orderBy: { name: "asc" } });

  const base: Prisma.StaffWhereInput = {
    ...(sp.dept ? { departmentId: sp.dept } : {}),
    ...(q ? { OR: [{ firstName: { contains: q, mode: "insensitive" } }, { lastName: { contains: q, mode: "insensitive" } }, { staffNo: { contains: q, mode: "insensitive" } }, { jobTitle: { contains: q, mode: "insensitive" } }] } : {}),
  };
  const serving = { ...base, status: "SERVING" as const };
  const [totalServing, nServing, nContract, nLeft, docRows] = await Promise.all([
    db.staff.count({ where: { status: "SERVING" } }),
    db.staff.count({ where: serving }),
    db.staff.count({ where: { ...serving, terms: { not: "PERMANENT" } } }),
    db.staff.count({ where: { ...base, status: { not: "SERVING" } } }),
    db.staffDocument.findMany({ where: { archivedAt: null }, select: { staffId: true, category: true } }),
  ]);
  const have = new Map<string, Set<string>>();
  for (const d of docRows) (have.get(d.staffId) ?? have.set(d.staffId, new Set()).get(d.staffId)!).add(d.category);
  const isMissing = (id: string) => REQUIRED_DOCUMENTS.some((c) => !have.get(id)?.has(c));

  const where: Prisma.StaffWhereInput = filter === "left" ? { ...base, status: { not: "SERVING" } } : filter === "contract" ? { ...serving, terms: { not: "PERMANENT" } } : serving;
  let list = await db.staff.findMany({ where, include: { department: true }, orderBy: [{ firstName: "asc" }, { lastName: "asc" }] });
  if (filter === "missing") list = list.filter((s) => isMissing(s.id));
  const nMissing = (await db.staff.findMany({ where: serving, select: { id: true } })).filter((s) => isMissing(s.id)).length;
  const page = Math.max(1, Number(sp.page) || 1);
  const pages = Math.max(1, Math.ceil(list.length / PAGE));
  const shown = list.slice((page - 1) * PAGE, page * PAGE);

  const link = (p: Record<string, string | undefined>) => {
    const s = new URLSearchParams(Object.entries({ q: q || undefined, dept: sp.dept, filter: filter === "serving" ? undefined : filter, page: page > 1 ? String(page) : undefined, ...p }).filter(([, v]) => v) as [string, string][]);
    return `/staff${s.size ? `?${s}` : ""}`;
  };
  const soon = dateOf(addDays(today, 60));

  const open = sp.open ? await db.staff.findUnique({
    where: { id: sp.open },
    include: { department: true, unit: true, supervisor: true, user: true, documents: { where: { archivedAt: null }, orderBy: { createdAt: "desc" } }, leaveRequests: { include: { type: true }, orderBy: { firstDay: "desc" }, take: 8 } },
  }) : null;
  const tab = sp.tab === "files" || sp.tab === "leave" ? sp.tab : "details";
  const openBal = open && tab === "leave" ? await balances(open.id) : [];

  return (
    <main className="shell-main">
      <PageHead title="Staff" sum={`${totalServing} people serving in ${departments.length} departments`} overlap={false}
        action={isHr ? <Link className="btn btn-filled" href="/staff/new"><Icon name="plus" small />Add staff member</Link> : null} />
      <div className="wrap">
        <div className="content under">
          {isHr ? <Link className="btn btn-filled btn-block only-phone" style={{ marginBottom: 14 }} href="/staff/new">Add staff member</Link> : null}
          <div className={open ? "split" : undefined}>
            <section className="card" aria-label="Staff list">
              <div className="toolbar" style={{ flexWrap: "wrap" }}>
                <form action="/staff" className="left" style={{ flexWrap: "wrap" }} role="search">
                  {filter !== "serving" ? <input type="hidden" name="filter" value={filter} /> : null}
                  <label className="sr-only" htmlFor="q">Search staff</label>
                  <input className="input" id="q" name="q" defaultValue={q} placeholder="Name, number or job" style={{ height: 40, width: 200 }} />
                  <label className="sr-only" htmlFor="dept">Department</label>
                  <select className="sel-box" id="dept" name="dept" defaultValue={sp.dept ?? ""} style={{ border: 0 }}>
                    <option value="">All departments</option>
                    {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                  <button className="btn btn-tonal" style={{ height: 40 }}>Search</button>
                </form>
              </div>
              <div className="chips" style={{ padding: "12px 16px", flexWrap: "wrap" }}>
                <Link className={`chip${filter === "serving" ? " on" : ""}`} href={link({ filter: undefined, page: undefined })}>Serving <span className="n">{nServing}</span></Link>
                <Link className={`chip${filter === "contract" ? " on" : ""}`} href={link({ filter: "contract", page: undefined })}>On contract <span className="n">{nContract}</span></Link>
                <Link className={`chip${filter === "missing" ? " on" : ""}`} href={link({ filter: "missing", page: undefined })}>Missing files <span className="n">{nMissing}</span></Link>
                <Link className={`chip${filter === "left" ? " on" : ""}`} href={link({ filter: "left", page: undefined })}>Left <span className="n">{nLeft}</span></Link>
              </div>
              {shown.length === 0 ? <div className="empty"><span className="ring"><Icon name="search" /></span><p className="b">No one found</p><p className="t-sup muted">Try another name, or choose All departments.</p></div> : (
                <>
                  <div className="only-phone">{shown.map((s) => (
                    <Link key={s.id} className="row" href={link({ open: s.id })}>
                      <span className="ini">{s.firstName[0]}{s.lastName[0]}</span>
                      <span className="grow"><span className="title" style={{ display: "block" }}>{s.firstName} {s.lastName}</span><span className="sub">{s.jobTitle} · {s.department.name}</span></span>
                      <Icon name="right" className="chev" />
                    </Link>
                  ))}</div>
                  <table className="tbl only-desk">
                    <thead><tr><th>Name</th><th>Staff no.</th><th>Job title</th><th>Department</th><th>Status</th></tr></thead>
                    <tbody>{shown.map((s) => (
                      <tr key={s.id} className={open?.id === s.id ? "sel" : undefined}>
                        <td><Link className="who" href={link({ open: s.id })}><span className="ini">{s.firstName[0]}{s.lastName[0]}</span>{s.firstName} {s.lastName}</Link></td>
                        <td>{s.staffNo}</td><td>{s.jobTitle}</td><td>{s.department.name}</td>
                        <td>{s.status !== "SERVING" ? <span className="pill pill-plain">{STATUS[s.status]}</span>
                          : s.contractEndsOn && s.contractEndsOn <= soon ? <span className="pill pill-amber">Ends {showFull(ymdOf(s.contractEndsOn))}</span>
                          : isMissing(s.id) ? <span className="pill pill-red">Missing files</span>
                          : <span className="pill pill-green">Serving</span>}</td>
                      </tr>
                    ))}</tbody>
                  </table>
                </>
              )}
              <div className="pager">
                <span>{list.length ? `${(page - 1) * PAGE + 1} to ${Math.min(page * PAGE, list.length)} of ${list.length}` : "0 people"}</span>
                <span style={{ display: "flex", gap: 8 }}>
                  {page > 1 ? <Link className="round light" href={link({ page: String(page - 1) })} aria-label="Previous page"><Icon name="left" /></Link> : null}
                  {page < pages ? <Link className="round light" href={link({ page: String(page + 1) })} aria-label="Next page"><Icon name="right" /></Link> : null}
                </span>
              </div>
            </section>

            {open ? (
              <aside className="card panel" aria-label={`${open.firstName} ${open.lastName}`} style={{ marginTop: 0 }}>
                <div className="panel-top">
                  <div className="panel-id">
                    <span className="ini">{open.firstName[0]}{open.lastName[0]}</span>
                    <div><h2 className="t-h2">{open.firstName} {open.lastName}</h2><p className="t-sup muted">{open.jobTitle} · {open.salaryScale}</p></div>
                    <Link className="round light panel-x" href={link({ open: undefined })} aria-label="Close"><Icon name="x" /></Link>
                  </div>
                  {open.status !== "SERVING" ? <p className="err-box">{STATUS[open.status]}{open.leftOn ? ` on ${showFull(ymdOf(open.leftOn))}` : ""}. {open.leftReason}</p> : null}
                  <div className="facts">
                    <div><p className="lab">Staff no.</p><p className="val">{open.staffNo}</p></div>
                    <div><p className="lab">Department</p><p className="val">{open.department.name}</p></div>
                    <div><p className="lab">Reports to</p><p className="val">{open.supervisor ? `${open.supervisor.firstName} ${open.supervisor.lastName}` : "None"}</p></div>
                    <div><p className="lab">Joined</p><p className="val">{showFull(ymdOf(open.dateJoined))}</p></div>
                  </div>
                  <div className="seg compact" role="tablist">
                    {(["details", "files", "leave"] as const).map((t) => (
                      <Link key={t} role="tab" aria-selected={tab === t} className={tab === t ? "on" : undefined} href={link({ open: open.id, tab: t === "details" ? undefined : t })}
                        style={{ display: "grid", placeItems: "center", height: 40, borderRadius: 9, fontWeight: 700, fontSize: 15, color: tab === t ? "var(--text)" : "var(--muted)", background: tab === t ? "var(--card)" : "none", boxShadow: tab === t ? "var(--shadow-raised)" : "none" }}>
                        {t === "details" ? "Details" : t === "files" ? "Files" : "Leave"}
                      </Link>
                    ))}
                  </div>
                </div>
                <div className="hr" />
                {tab === "details" ? (
                  <div className="card-pad gap12">
                    <div className="facts">
                      <div><p className="lab">Unit</p><p className="val">{open.unit?.name ?? "None"}</p></div>
                      <div><p className="lab">Terms</p><p className="val">{TERMS[open.terms]}</p></div>
                      <div><p className="lab">Confirmed in service</p><p className="val">{open.confirmedOn ? showFull(ymdOf(open.confirmedOn)) : "Not yet"}</p></div>
                      <div><p className="lab">Contract ends</p><p className="val">{open.contractEndsOn ? showFull(ymdOf(open.contractEndsOn)) : "Not on contract"}</p></div>
                      <div><p className="lab">Phone</p><p className="val">{open.phone ?? "Missing"}</p></div>
                      <div><p className="lab">Email</p><p className="val" style={{ overflowWrap: "anywhere" }}>{open.email ?? "Missing"}</p></div>
                      <div><p className="lab">Next of kin</p><p className="val">{open.nextOfKinName ? `${open.nextOfKinName}${open.nextOfKinRelation ? ` (${open.nextOfKinRelation})` : ""}` : "Missing"}</p></div>
                      <div><p className="lab">Next of kin phone</p><p className="val">{open.nextOfKinPhone ?? "Missing"}</p></div>
                      <div><p className="lab">Fingerprint number</p><p className="val">{open.machineUserId ?? open.staffNo.replace(/\D/g, "").replace(/^0+/, "")}</p></div>
                      <div><p className="lab">Account</p><p className="val">{open.user ? (open.user.active ? "Active" : "Switched off") : "None"}{open.user && needsTwoStep(open.user.roles) ? (open.user.totpEnabledAt ? " · two-step on" : " · two-step not set up yet") : ""}</p></div>
                    </div>
                    {isHr ? <PersonTools id={open.id} serving={open.status === "SERVING"} hasAccount={!!open.user} twoStepOn={!!open.user?.totpEnabledAt} /> : null}
                  </div>
                ) : tab === "files" ? (
                  <div>
                    {open.documents.map((d) => (
                      <div key={d.id} className="row">
                        <span className="ini ic"><Icon name={d.restricted ? "lock" : "file"} small /></span>
                        <span className="grow"><span className="title" style={{ display: "block" }}>{d.title}</span><span className="sub">{d.title !== d.category ? `${d.category} · ` : ""}added {showFull(todayYmd(d.createdAt))}{d.restricted ? " · HR and Permanent Secretary only" : ""}</span></span>
                        <a className="round light" href={`/files/${d.id}`} aria-label={`Download ${d.title}`}><Icon name="download" small /></a>
                      </div>
                    ))}
                    {REQUIRED_DOCUMENTS.filter((c) => !open.documents.some((d) => d.category === c)).map((c) => (
                      <div key={c} className="row"><span className="ini bad"><Icon name="alert" small /></span><span className="grow"><span className="title" style={{ display: "block" }}>{c}</span><span className="sub">Not on file</span></span><span className="pill pill-red">Missing</span></div>
                    ))}
                    {isHr ? <div className="card-pad"><FileTools staffId={open.id} documents={open.documents.map((d) => ({ id: d.id, title: d.title }))} /></div> : null}
                  </div>
                ) : (
                  <div>
                    <div className="tiles">{openBal.filter((b) => ["ANNUAL", "SPECIAL", "SICK"].includes(b.typeCode)).map((b) => (
                      <div key={b.typeCode} className="tile"><span className="lab">{b.typeCode === "SICK" ? "Sick taken" : `${b.name} left`}</span><span className="num">{b.typeCode === "SICK" ? b.taken : b.left} <small>days</small></span></div>
                    ))}</div>
                    <div className="hr" />
                    {open.leaveRequests.length === 0 ? <p className="card-pad t-sup muted">No leave this year.</p> : open.leaveRequests.map((r) => (
                      <Link key={r.id} className="row" href={`/leave/${r.id}`}>
                        <span className="grow"><span className="title" style={{ display: "block" }}>{r.type.name} leave</span><span className="sub">{showFull(ymdOf(r.firstDay))} · {r.workingDays} days</span></span>
                        <LeaveStatus status={r.status} />
                      </Link>
                    ))}
                  </div>
                )}
              </aside>
            ) : null}
          </div>
        </div>
      </div>
    </main>
  );
}
