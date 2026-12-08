"use client";
import { useActionState, useState } from "react";
import { decideTargetsAction, fileAppraisalAction, rateAction, saveTargetsAction, selfScoreAction, staffCommentAction } from "../actions";

const SCORES: [number, string][] = [[5, "Outstanding"], [4, "Very good"], [3, "Good"], [2, "Fair"], [1, "Poor"]];
const MAX = 8;

type T = { id: string; objective: string; measure: string; selfScore: number | null; selfNote: string | null };

export function TargetsForm({ id, initial, appraiserName }: { id: string; initial: { objective: string; measure: string }[]; appraiserName: string | null }) {
  const [state, action, pending] = useActionState(saveTargetsAction, undefined);
  const [rows, setRows] = useState(initial.length ? initial : [{ objective: "", measure: "" }]);
  const set = (i: number, k: "objective" | "measure", v: string) => setRows((r) => r.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  return (
    <form action={action} className="stack" noValidate>
      <input type="hidden" name="id" value={id} />
      {state?.error ? <p className="err-box" role="alert">Nothing was saved. {state.error}</p> : null}
      {rows.map((r, i) => (
        <section key={i} className="card card-pad gap12" aria-label={`Target ${i + 1}`}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h2 className="t-row">Target {i + 1}</h2>
            {rows.length > 1 ? <button type="button" className="btn btn-text" onClick={() => setRows((x) => x.filter((_, j) => j !== i))}>Remove</button> : null}
          </div>
          <div className="field"><label htmlFor={`objective_${i}`}>What you will do</label>
            <textarea className="input" id={`objective_${i}`} name={`objective_${i}`} maxLength={300} value={r.objective} onChange={(e) => set(i, "objective", e.target.value)} placeholder="For example: Run integrity training for staff of 6 district local governments" /></div>
          <div className="field"><label htmlFor={`measure_${i}`}>How it will be measured</label>
            <input className="input" id={`measure_${i}`} name={`measure_${i}`} maxLength={300} value={r.measure} onChange={(e) => set(i, "measure", e.target.value)} placeholder="For example: 6 trainings held, with attendance lists, by 30 June" /></div>
        </section>
      ))}
      {rows.length < MAX ? <button type="button" className="btn btn-tonal" onClick={() => setRows((x) => [...x, { objective: "", measure: "" }])}>Add another target</button> : <p className="t-sup muted">{MAX} targets is the most.</p>}
      <div className="footer-bar">
        {/* "Save for now" comes first, so pressing Enter in a field saves rather than sends */}
        <div style={{ display: "flex", gap: 10 }}>
          <button className="btn btn-tonal" style={{ flex: 1 }} name="send" value="0" disabled={pending}>Save for now</button>
          <button className="btn btn-filled" style={{ flex: 2 }} name="send" value="1" disabled={pending}>{pending ? "Saving…" : "Send to appraiser"}</button>
        </div>
        <p className="note">{appraiserName ? `Goes to ${appraiserName}` : "You have no appraiser set. Ask the HR office."}</p>
      </div>
    </form>
  );
}

export function AgreeForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState(decideTargetsAction, undefined);
  const [back, setBack] = useState(false);
  return (
    <form action={action} className={back ? "card card-pad gap12" : undefined} noValidate>
      <input type="hidden" name="id" value={id} />
      {state?.error ? <p className="err-box" role="alert" style={{ marginBottom: 12 }}>{state.error}</p> : null}
      {back ? (
        <>
          <h2 className="t-row">Send the targets back</h2>
          <div className="field"><label htmlFor="note">What should change?</label><textarea className="input" id="note" name="note" maxLength={500} autoFocus /></div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: 10 }}>
            <button type="button" className="btn btn-tonal" onClick={() => setBack(false)}>Cancel</button>
            <button className="btn btn-filled" name="decision" value="return" disabled={pending}>{pending ? "Saving…" : "Send back"}</button>
          </div>
        </>
      ) : (
        <div className="footer-bar">
          <div className="pair">
            <button type="button" className="btn btn-tonal" onClick={() => setBack(true)}>Send back</button>
            <button className="btn btn-filled" name="decision" value="agree" disabled={pending}>{pending ? "Saving…" : "Agree targets"}</button>
          </div>
        </div>
      )}
    </form>
  );
}

/** Self-assessment (the staff member) or the appraiser's scores, one score per target. */
export function ScoreForm({ id, mode, targets }: { id: string; mode: "self" | "rate"; targets: T[] }) {
  const [state, action, pending] = useActionState(mode === "self" ? selfScoreAction : rateAction, undefined);
  return (
    <form action={action} className="stack" noValidate>
      <input type="hidden" name="id" value={id} />
      {state?.error ? <p className="err-box" role="alert">Nothing was sent. {state.error}</p> : null}
      {targets.map((t, i) => (
        <fieldset key={t.id} className="card card-pad gap12" style={{ border: 0 }}>
          <legend className="sr-only">Target {i + 1}</legend>
          <div className="gap8">
            <p className="t-sup muted">Target {i + 1}</p>
            <p className="b">{t.objective}</p>
            <p className="t-sup"><span className="muted">Measured by: </span>{t.measure}</p>
            {mode === "rate" && t.selfScore ? <p className="t-sup"><span className="muted">Their own score: </span><b>{t.selfScore}, {SCORES.find((s) => s[0] === t.selfScore)?.[1]}</b>{t.selfNote ? ` · ${t.selfNote}` : ""}</p> : null}
          </div>
          <div className="field">
            <label htmlFor={`score_${t.id}`}>{mode === "self" ? "Your score" : "Your score for them"}</label>
            <select className="input" id={`score_${t.id}`} name={`score_${t.id}`} defaultValue="">
              <option value="" disabled>Choose</option>
              {SCORES.map(([n, w]) => <option key={n} value={n}>{n}, {w}</option>)}
            </select>
          </div>
          <div className="field"><label htmlFor={`note_${t.id}`}>{mode === "self" ? "What you achieved" : "Comment"} <span className="tag">Optional</span></label>
            <input className="input" id={`note_${t.id}`} name={`note_${t.id}`} maxLength={500} /></div>
        </fieldset>
      ))}
      {mode === "rate" ? (
        <section className="card card-pad gap12">
          <div className="field"><label htmlFor="comment">Overall comment</label><textarea className="input" id="comment" name="comment" maxLength={1000} placeholder="Strengths, what to improve, and any training needed" /></div>
        </section>
      ) : null}
      <div className="footer-bar">
        <button className="btn btn-filled btn-block" disabled={pending}>{pending ? "Sending…" : mode === "self" ? "Send my scores" : "Send scores"}</button>
        <p className="note">{mode === "self" ? "Goes to your appraiser" : "They see your scores; the HR office files it"}</p>
      </div>
    </form>
  );
}

export function CommentForm({ id, initial }: { id: string; initial: string }) {
  const [state, action, pending] = useActionState(staffCommentAction, undefined);
  return (
    <form action={action} className="card card-pad gap12" noValidate>
      <input type="hidden" name="id" value={id} />
      {state?.error ? <p className="err-box" role="alert">{state.error}</p> : null}
      <div className="field"><label htmlFor="comment">Your comment <span className="tag">Optional</span></label>
        <textarea className="input" id="comment" name="comment" maxLength={1000} defaultValue={initial} placeholder="Anything you want on the record before the HR office files it" /></div>
      <button className="btn btn-tonal" disabled={pending}>{pending ? "Saving…" : "Save comment"}</button>
    </form>
  );
}

export function FileForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState(fileAppraisalAction, undefined);
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      {state?.error ? <p className="err-box" role="alert" style={{ marginBottom: 12 }}>{state.error}</p> : null}
      <div className="footer-bar"><button className="btn btn-filled btn-block" disabled={pending}>{pending ? "Saving…" : "File appraisal"}</button></div>
    </form>
  );
}
