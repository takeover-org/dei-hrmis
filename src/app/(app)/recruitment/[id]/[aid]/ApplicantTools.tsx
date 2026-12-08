"use client";
import { useActionState, useState } from "react";
import { moveApplicantAction } from "../../actions";

type Stage = "SHORTLISTED" | "INTERVIEWED" | "NOT_TAKEN" | "WITHDRAWN" | "APPLIED" | "APPOINTED";

export function ApplicantTools({ id, vacancyId, next, today }: { id: string; vacancyId: string; next: Stage[]; today: string }) {
  const [state, action, pending] = useActionState(moveApplicantAction, undefined);
  const [mode, setMode] = useState<"none" | "INTERVIEWED" | "NOT_TAKEN" | "WITHDRAWN">("none");
  const back = <button type="button" className="btn btn-tonal" onClick={() => setMode("none")}>Back</button>;
  return (
    <form action={action} className="card card-pad gap12" noValidate>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="vacancyId" value={vacancyId} />
      <h2 className="t-row">Next step</h2>
      {state?.error ? <p className="err-box" role="alert">{state.error}</p> : null}
      {mode === "INTERVIEWED" ? (
        <>
          <div className="two">
            <div className="field"><label htmlFor="interviewOn">Interview date</label><input className="input" id="interviewOn" name="interviewOn" type="date" max={today} defaultValue={today} /></div>
            <div className="field"><label htmlFor="interviewScore">Score (out of 100)</label><input className="input" id="interviewScore" name="interviewScore" type="number" min={0} max={100} inputMode="numeric" /></div>
          </div>
          <div className="field"><label htmlFor="note">Panel note <span className="tag">Optional</span></label><input className="input" id="note" name="note" maxLength={500} /></div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: 10 }}>{back}<button className="btn btn-filled" name="to" value="INTERVIEWED" disabled={pending}>{pending ? "Saving…" : "Save interview"}</button></div>
        </>
      ) : mode !== "none" ? (
        <>
          <div className="field"><label htmlFor="note">{mode === "NOT_TAKEN" ? "Why not taken" : "Note"}</label><input className="input" id="note" name="note" maxLength={500} autoFocus placeholder={mode === "NOT_TAKEN" ? "For example: did not meet the minimum qualification" : "For example: took another job"} /></div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: 10 }}>{back}<button className="btn btn-filled" name="to" value={mode} disabled={pending}>{pending ? "Saving…" : mode === "NOT_TAKEN" ? "Record not taken" : "Record withdrawn"}</button></div>
        </>
      ) : (
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          {next.includes("SHORTLISTED") ? <button className="btn btn-tonal" style={{ flex: 1 }} name="to" value="SHORTLISTED" disabled={pending}>Shortlist</button> : null}
          {next.includes("INTERVIEWED") ? <button type="button" className="btn btn-tonal" style={{ flex: 1 }} onClick={() => setMode("INTERVIEWED")}>Record interview</button> : null}
          {next.includes("NOT_TAKEN") ? <button type="button" className="btn btn-text" onClick={() => setMode("NOT_TAKEN")}>Not taken</button> : null}
          {next.includes("WITHDRAWN") ? <button type="button" className="btn btn-text" onClick={() => setMode("WITHDRAWN")}>Withdrew</button> : null}
        </div>
      )}
    </form>
  );
}
