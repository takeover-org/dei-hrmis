"use client";
import { useActionState, useState } from "react";
import { decideOutAction } from "../actions";

export function OutDecision({ id, canDecide, canCancel }: { id: string; canDecide: boolean; canCancel: boolean }) {
  const [state, action, pending] = useActionState(decideOutAction, undefined);
  const [mode, setMode] = useState<"none" | "return" | "cancel">("none");
  if (!canDecide && !canCancel) return null;
  if (mode !== "none") {
    const isReturn = mode === "return";
    return (
      <form action={action} className="card card-pad gap12" noValidate>
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="decision" value={mode} />
        <h2 className="t-row">{isReturn ? "Send it back" : "Withdraw this request"}</h2>
        {state?.error ? <p className="err-box" role="alert">{state.error}</p> : null}
        <div className="field">
          <label htmlFor="note">{isReturn ? "Why are you sending it back?" : "Reason"} {isReturn ? null : <span className="tag">Optional</span>}</label>
          <textarea className="input" id="note" name="note" maxLength={500} autoFocus />
        </div>
        <div className="pair" style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: 10 }}>
          <button type="button" className="btn btn-tonal" onClick={() => setMode("none")}>Cancel</button>
          <button className="btn btn-filled" disabled={pending}>{pending ? "Saving…" : isReturn ? "Send back" : "Withdraw request"}</button>
        </div>
      </form>
    );
  }
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      {state?.error ? <p className="err-box" role="alert" style={{ marginBottom: 12 }}>{state.error}</p> : null}
      <div className="footer-bar">
        {canDecide ? (
          <div className="pair">
            <button type="button" className="btn btn-tonal" onClick={() => setMode("return")}>Send back</button>
            <button className="btn btn-filled" name="decision" value="approve" disabled={pending}>{pending ? "Saving…" : "Approve"}</button>
          </div>
        ) : (
          <button type="button" className="btn btn-tonal btn-block" onClick={() => setMode("cancel")}>Withdraw request</button>
        )}
      </div>
    </form>
  );
}
