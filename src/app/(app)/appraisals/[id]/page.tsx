import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/dal";
import { appraisalForViewer } from "@/lib/appraisal/service";
import { fyLabel, overallTenths, overallWord, SCORE_WORDS, showTenths } from "@/lib/appraisal/rules";
import { showShort, todayYmd } from "@/lib/dates";
import { PageHead } from "@/components/PageHead";
import { Icon } from "@/components/Icon";
import { AppraisalStatus } from "@/components/AppraisalStatus";
import { AgreeForm, CommentForm, FileForm, ScoreForm, TargetsForm } from "./AppraisalForms";

export const metadata = { title: "Appraisal" };

const DONE: Record<string, string> = {
  saved: "Saved. Send it to your appraiser when you are ready.",
  sent: "Sent to your appraiser.",
  agreed: "Targets agreed. They have been told.",
  returned: "Sent back with your note.",
  scored: "Your scores have gone to your appraiser.",
  rated: "Scores sent. The HR office will file it.",
  commented: "Your comment is saved.",
  filed: "Filed.",
};

const when = (d: Date | null) => (d ? showShort(todayYmd(d)) : "");

export default async function AppraisalPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ done?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const user = await requireUser();
  const v = await appraisalForViewer(user, id);
  if (!v) notFound();
  const { a, appraiser, can } = v;
  const who = `${a.staff.firstName} ${a.staff.lastName}`;
  const appraiserName = appraiser ? `${appraiser.firstName} ${appraiser.lastName}` : null;
  const overall = overallTenths(a.targets.map((t) => t.score));
  const order = ["PLANNING", "TARGETS_SENT", "TARGETS_AGREED", "SELF_DONE", "RATED", "FILED"];
  const at = order.indexOf(a.status);
  const steps: [string, number, string][] = [
    [v.isOwner ? "You write your targets" : `${a.staff.firstName} writes targets`, 1, when(a.targetsSentAt)],
    [`${appraiserName ?? "The appraiser"} agrees them`, 2, when(a.targetsAgreedAt)],
    [v.isOwner ? "You score yourself at year end" : `${a.staff.firstName} scores themselves`, 3, when(a.selfDoneAt)],
    [`${appraiserName ?? "The appraiser"} gives scores`, 4, when(a.ratedAt)],
    ["The HR office files it", 5, when(a.filedAt)],
  ];
  const editing = can.editTargets || can.selfScore || can.rate;

  return (
    <main className="shell-main form">
      <PageHead narrow title={v.isOwner ? "Your appraisal" : who} sum={`Financial year ${fyLabel(a.fyStart)}${v.isOwner ? "" : ` · ${a.staff.jobTitle}`}`} back={v.isOwner ? "/appraisals" : v.isAppraiser || can.file ? "/approvals" : "/appraisals"} overlap={false} />
      <div className="wrap narrow">
        <div className="content under stack">
          {sp.done && DONE[sp.done] ? <p className="ok-box" role="status">{DONE[sp.done]}</p> : null}
          <section className="card card-pad gap12">
            <p style={{ display: "flex", gap: 8, alignItems: "center" }}><AppraisalStatus status={a.status} /><span className="t-sup muted">{a.staff.department.name}</span></p>
            <div className="facts">
              <div><p className="lab">Appraiser</p><p className="val">{appraiserName ?? "None set"}</p></div>
              <div><p className="lab">Targets</p><p className="val">{a.targets.length}</p></div>
              {overall !== null ? <div><p className="lab">Overall</p><p className="val">{showTenths(overall)} of 5, {overallWord(overall)}</p></div> : null}
            </div>
            {a.returnNote && a.status === "PLANNING" ? <p className="err-box">Sent back: {a.returnNote}</p> : null}
          </section>

          {!editing ? (
            <section className="card card-pad gap12" aria-label="Steps">
              <h2 className="t-row">Steps</h2>
              <div className="tl">
                {steps.map(([label, n, date]) => (
                  <div key={n} className="tl-item">
                    <span className={`tl-dot${at >= n ? " done" : at === n - 1 ? " now" : ""}`}>{at >= n ? <Icon name="check" small /> : at === n - 1 ? <Icon name="clock" small /> : null}</span>
                    <div><p className={at >= n - 1 ? "b" : "muted"}>{label}</p>{date ? <p className="t-sup muted">{date}</p> : null}</div>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {can.editTargets ? (
            <>
              <p className="t-sup">Write between one and eight targets for {fyLabel(a.fyStart)}: what you will do, and how anyone can tell it was done. Use your department&apos;s work plan.</p>
              <TargetsForm id={a.id} initial={a.targets.map((t) => ({ objective: t.objective, measure: t.measure }))} appraiserName={appraiserName} />
            </>
          ) : can.selfScore ? (
            <>
              <p className="t-sup">Score yourself on each target at the end of the year. Your appraiser sees your scores, then gives theirs.</p>
              <ScoreForm id={a.id} mode="self" targets={a.targets} />
            </>
          ) : can.rate ? (
            <>
              <p className="t-sup">Give {a.staff.firstName} a score for each target. You can see the score they gave themselves.</p>
              <ScoreForm id={a.id} mode="rate" targets={a.targets} />
            </>
          ) : (
            <section className="card" aria-label="Targets">
              <div className="card-head"><h2 className="t-row">Targets</h2></div>
              {a.targets.length === 0 ? <div className="empty"><p className="b">No targets yet</p></div> : a.targets.map((t, i) => (
                <div key={t.id} className="row" style={{ alignItems: "flex-start" }}>
                  <span className="ini">{i + 1}</span>
                  <span className="grow gap8" style={{ display: "flex", flexDirection: "column" }}>
                    <span className="title">{t.objective}</span>
                    <span className="sub">Measured by: {t.measure}</span>
                    {t.selfScore ? <span className="t-sup"><span className="muted">Own score: </span>{t.selfScore}, {SCORE_WORDS[t.selfScore]}{t.selfNote ? ` · ${t.selfNote}` : ""}</span> : null}
                    {t.score ? <span className="t-sup"><span className="muted">Appraiser: </span><b>{t.score}, {SCORE_WORDS[t.score]}</b>{t.note ? ` · ${t.note}` : ""}</span> : null}
                  </span>
                </div>
              ))}
            </section>
          )}

          {a.appraiserComment ? (
            <section className="card card-pad gap8">
              <p className="t-sup muted">Appraiser&apos;s comment</p>
              <p>{a.appraiserComment}</p>
              {a.staffComment && !can.comment ? <><p className="t-sup muted" style={{ marginTop: 8 }}>{v.isOwner ? "Your comment" : `${a.staff.firstName}'s comment`}</p><p>{a.staffComment}</p></> : null}
            </section>
          ) : null}

          {can.agree ? <AgreeForm id={a.id} /> : null}
          {can.comment ? <CommentForm id={a.id} initial={a.staffComment ?? ""} /> : null}
          {can.file ? <FileForm id={a.id} /> : null}
        </div>
      </div>
    </main>
  );
}
