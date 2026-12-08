"use client";
import { useActionState, useState } from "react";
import { vacancyStatusAction } from "../actions";

export function VacancyTools({ id, status }: { id: string; status: "OPEN" | "CLOSED" }) {
  const [state, action, pending] = useActionState(vacancyStatusAction, undefined);
  const [cancelling, setCancelling] = useState(false);
  return (
    <form action={action} className="card card-pad gap12" noValidate>
      <input type="hidden" name="id" value={id} />
      <h2 className="t-row">Vacancy</h2>
      {state?.error ? <p className="err-box" role="alert">{state.error}</p> : null}
      {cancelling ? (
        <>
          <div className="field"><label htmlFor="note">Why is it cancelled?</label><input className="input" id="note" name="note" maxLength={300} autoFocus placeholder="For example: the post was not funded this year" /></div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: 10 }}>
            <button type="button" className="btn btn-tonal" onClick={() => setCancelling(false)}>Back</button>
            <button className="btn btn-filled" name="to" value="CANCELLED" disabled={pending}>{pending ? "Saving…" : "Cancel vacancy"}</button>
          </div>
        </>
      ) : (
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          {status === "OPEN" ? <button className="btn btn-tonal" style={{ flex: 1 }} name="to" value="CLOSED" disabled={pending}>Close applications</button> : null}
          {status === "CLOSED" ? <button className="btn btn-tonal" style={{ flex: 1 }} name="to" value="FILLED" disabled={pending}>Mark as filled</button> : null}
          {status === "CLOSED" ? <button className="btn btn-text" name="to" value="OPEN" disabled={pending}>Open again</button> : null}
          <button type="button" className="btn btn-text" style={{ color: "var(--red)" }} onClick={() => setCancelling(true)}>Cancel vacancy</button>
        </div>
      )}
    </form>
  );
}
