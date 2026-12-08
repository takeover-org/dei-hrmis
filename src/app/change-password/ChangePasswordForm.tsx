"use client";
import { useActionState } from "react";
import { changePassword } from "../sign-in/actions";

export function ChangePasswordForm() {
  const [state, action, pending] = useActionState(changePassword, undefined);
  return (
    <form action={action} className="card card-pad gap12" noValidate>
      {state?.error ? <p className="err-box" role="alert">{state.error}</p> : null}
      <div className="field">
        <label htmlFor="password">New password</label>
        <input className="input" id="password" name="password" type="password" autoComplete="new-password" aria-describedby="pw-help" required />
        <p className="help" id="pw-help">At least 10 characters. A short sentence is easy to remember.</p>
      </div>
      <div className="field">
        <label htmlFor="confirm">Type it again</label>
        <input className="input" id="confirm" name="confirm" type="password" autoComplete="new-password" required />
      </div>
      <button className="btn btn-filled btn-block" disabled={pending}>{pending ? "Saving…" : "Save password"}</button>
    </form>
  );
}
