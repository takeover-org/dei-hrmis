"use client";
import { useActionState, useState } from "react";
import { decideAction } from "@/app/(app)/leave/actions";

/** The one decision for this request: [Send back] [Recommend/Approve], or [Withdraw] for the applicant. */
export function DecisionBar({ id, back, canRecommend, canApprove, canCancel }: {
  id: string; back: string; canRecommend: boolean; canApprove: boolean; canCancel: boolean; viewerIsHr: boolean;
}) {
  const [state, action, pending] = useActionState(decideAction, undefined);
  const [mode, setMode] = useState<"none" | "return" | "cancel">("none");
  const primary = canApprove ? { decision: "approve", label: "Approve leave" } : canRecommend ? { decision: "recommend", label: "Recommend leave" } : null;
  if (!primary && !canCancel) return null;

  if (mode !== "none") {
    const isReturn = mode === "return";
    return (
      <form action={action} className="card card-pad gap12" noValidate>
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="back" value={back} />
        <input type="hidden" name="decision" value={mode} />
        <h2 className="t-row">{isReturn ? "Send it back" : "Withdraw this request"}</h2>
        {state?.error ? <p className="err-box" role="alert">{state.error}</p> : null}
        <div className="field">
          <label htmlFor="note">{isReturn ? "Why are you sending it back?" : "Reason"} {isReturn ? null : <span className="tag">Optional</span>}</label>
          <textarea className="input" id="note" name="note" maxLength={500} required={isReturn} autoFocus placeholder={isReturn ? "For example: please choose dates after the 18th" : ""} />
        </div>
        <div className="footer-bar" style={{ position: "static", transform: "none", boxShadow: "none", padding: 0, background: "none" }}>
          <div className="pair">
            <button type="button" className="btn btn-tonal" onClick={() => setMode("none")}>Cancel</button>
            <button className="btn btn-filled" disabled={pending}>{pending ? "Saving…" : isReturn ? "Send back" : "Withdraw request"}</button>
          </div>
        </div>
      </form>
    );
  }

  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="back" value={back} />
      {state?.error ? <p className="err-box" role="alert" style={{ marginBottom: 12 }}>{state.error}</p> : null}
      <div className="footer-bar">
        {primary ? (
          <div className="pair">
            <button type="button" className="btn btn-tonal" onClick={() => setMode("return")}>Send back</button>
            <button className="btn btn-filled" name="decision" value={primary.decision} disabled={pending}>{pending ? "Saving…" : primary.label}</button>
          </div>
        ) : (
          <button type="button" className="btn btn-tonal btn-block" onClick={() => setMode("cancel")}>Withdraw request</button>
        )}
      </div>
    </form>
  );
}
