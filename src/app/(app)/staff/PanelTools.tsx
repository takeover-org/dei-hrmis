"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { archiveFile, endEmployment, resetPassword, resetTwoStepAction, uploadFile } from "./actions";
import { Icon } from "@/components/Icon";

const CATEGORIES = ["Appointment letter", "Confirmation letter", "Academic certificates", "Professional certificates", "National ID copy", "Next of kin form", "Promotion or transfer letter", "Disciplinary record", "Appraisal report", "Other"];

export function FileTools({ staffId, documents }: { staffId: string; documents: { id: string; title: string }[] }) {
  const [up, upAction, upPending] = useActionState(uploadFile, undefined);
  const [ar, arAction, arPending] = useActionState(archiveFile, undefined);
  const [mode, setMode] = useState<"none" | "add" | "remove">("none");
  if (mode === "add") return (
    <form action={upAction} className="gap12" noValidate>
      <input type="hidden" name="staffId" value={staffId} />
      {up?.error ? <p className="err-box" role="alert">Nothing was added. {up.error}</p> : null}
      {up?.ok ? <p className="ok-box" role="status">{up.ok}</p> : null}
      <div className="field"><label htmlFor="category">What is it</label>
        <select className="input" id="category" name="category" defaultValue="">{[<option key="" value="" disabled>Choose</option>, ...CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)]}</select></div>
      <div className="field"><label htmlFor="title">Title <span className="tag">Optional</span></label><input className="input" id="title" name="title" maxLength={120} placeholder="For example: Bachelor's degree certificate" /></div>
      <div className="field"><label htmlFor="file">File (PDF, JPG or PNG, up to 10 MB)</label><input className="input" style={{ paddingTop: 13 }} id="file" name="file" type="file" accept="application/pdf,image/jpeg,image/png" /></div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: 10 }}>
        <button type="button" className="btn btn-tonal" onClick={() => setMode("none")}>Close</button>
        <button className="btn btn-filled" disabled={upPending}>{upPending ? "Adding…" : "Add file"}</button>
      </div>
    </form>
  );
  if (mode === "remove") return (
    <form action={arAction} className="gap12" noValidate>
      {ar?.error ? <p className="err-box" role="alert">{ar.error}</p> : null}
      {ar?.ok ? <p className="ok-box" role="status">{ar.ok}</p> : null}
      <div className="field"><label htmlFor="id">Which file</label>
        <select className="input" id="id" name="id">{documents.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}</select></div>
      <div className="field"><label htmlFor="reason">Why remove it</label><input className="input" id="reason" name="reason" maxLength={200} placeholder="For example: added to the wrong person" /></div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: 10 }}>
        <button type="button" className="btn btn-tonal" onClick={() => setMode("none")}>Close</button>
        <button className="btn btn-filled" disabled={arPending}>{arPending ? "Saving…" : "Remove from list"}</button>
      </div>
    </form>
  );
  return (
    <div style={{ display: "flex", gap: 10 }}>
      <button type="button" className="btn btn-tonal" style={{ flex: 1 }} onClick={() => setMode("add")}><Icon name="upload" small />Add a file</button>
      {documents.length ? <button type="button" className="btn btn-text" onClick={() => setMode("remove")}>Remove a file</button> : null}
    </div>
  );
}

export function PersonTools({ id, serving, hasAccount, twoStepOn }: { id: string; serving: boolean; hasAccount: boolean; twoStepOn: boolean }) {
  const [pw, pwAction, pwPending] = useActionState(resetPassword, undefined);
  const [ts, tsAction, tsPending] = useActionState(resetTwoStepAction, undefined);
  const [end, endAction, endPending] = useActionState(endEmployment, undefined);
  const [mode, setMode] = useState<"none" | "end">("none");
  return (
    <div className="gap12">
      {pw?.error ? <p className="err-box" role="alert">{pw.error}</p> : null}
      {pw?.tempPassword ? <div className="ok-box gap8" role="status"><p>{pw.ok}</p><p style={{ fontSize: 22, letterSpacing: 1 }}>{pw.tempPassword}</p></div> : null}
      {end?.ok ? <p className="ok-box" role="status">{end.ok}</p> : null}
      {ts?.error ? <p className="err-box" role="alert">{ts.error}</p> : null}
      {ts?.ok ? <p className="ok-box" role="status">{ts.ok}</p> : null}
      {mode === "end" ? (
        <form action={endAction} className="card card-pad gap12" style={{ boxShadow: "none", background: "var(--field)" }} noValidate>
          <input type="hidden" name="id" value={id} />
          <h3 className="t-row">Record that this person is leaving</h3>
          {end?.error ? <p className="err-box" role="alert">{end.error}</p> : null}
          <div className="field"><label htmlFor="status">Why</label>
            <select className="input" id="status" name="status" defaultValue="">
              <option value="" disabled>Choose</option><option value="RETIRED">Retired</option><option value="RESIGNED">Resigned</option><option value="TRANSFERRED">Transferred</option>
              <option value="CONTRACT_ENDED">Contract ended</option><option value="DISMISSED">Dismissed</option><option value="DECEASED">Deceased</option>
            </select></div>
          <div className="field"><label htmlFor="leftOn">Last day of service</label><input className="input" type="date" id="leftOn" name="leftOn" /></div>
          <div className="field"><label htmlFor="leftReason">Note for the record</label><input className="input" id="leftReason" name="leftReason" maxLength={300} /></div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: 10 }}>
            <button type="button" className="btn btn-tonal" onClick={() => setMode("none")}>Cancel</button>
            <button className="btn btn-filled" disabled={endPending}>{endPending ? "Saving…" : "Record departure"}</button>
          </div>
        </form>
      ) : (
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <Link className="btn btn-tonal" style={{ flex: 1 }} href={`/staff/${id}/edit`}>Edit details</Link>
          {hasAccount && serving ? <form action={pwAction}><input type="hidden" name="id" value={id} /><button className="btn btn-text" disabled={pwPending}>Reset password</button></form> : null}
          {hasAccount && serving && twoStepOn && !ts?.ok ? <form action={tsAction}><input type="hidden" name="id" value={id} /><button className="btn btn-text" disabled={tsPending}>Reset two-step sign-in</button></form> : null}
          {serving ? <button type="button" className="btn btn-text" style={{ color: "var(--red)" }} onClick={() => setMode("end")}>Record leaving</button> : null}
        </div>
      )}
    </div>
  );
}
