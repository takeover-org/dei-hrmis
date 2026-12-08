"use client";
import Link from "next/link";
import { useActionState } from "react";
import { importAction } from "../actions";

export function ImportForm() {
  const [state, action, pending] = useActionState(importAction, undefined);
  return (
    <form action={action} className="card card-pad gap12" noValidate>
      {state?.error ? <p className="err-box" role="alert">Nothing was added. {state.error}</p> : null}
      {state?.done ? (
        <div className="ok-box gap8" role="status">
          <p>Added. {state.done.daysMatched} sign-in days from {state.done.rowsRead} rows.</p>
          {state.done.unmatched.length ? <p className="t-sup" style={{ color: "var(--amber)" }}>Not matched to anyone: machine numbers {state.done.unmatched.join(", ")}.</p> : null}
          {state.done.problems.length ? <p className="t-sup" style={{ color: "var(--amber)" }}>{state.done.problems.join(" ")}</p> : null}
          <Link className="link t-sup" href="/attendance">See the register</Link>
        </div>
      ) : null}
      <div className="field">
        <label htmlFor="file">Fingerprint file (attlog.dat or CSV)</label>
        <input className="input" style={{ paddingTop: 13 }} id="file" name="file" type="file" accept=".csv,.txt,.dat,text/csv,text/plain" required />
      </div>
      <button className="btn btn-filled btn-block" disabled={pending}>{pending ? "Adding…" : "Add file"}</button>
    </form>
  );
}
