"use client";
import { useActionState, useState } from "react";
import { signIn } from "./actions";

export function SignInForm() {
  const [state, action, pending] = useActionState(signIn, undefined);
  const [show, setShow] = useState(false);
  return (
    <form action={action} className="card card-pad gap12" noValidate>
      <div className="gap8">
        <h2 className="t-h2">Sign in</h2>
        <p className="t-sup muted">Use your staff number, for example DEI/0142.</p>
      </div>
      {state?.error ? <p className="err-box" role="alert">{state.error}</p> : null}
      <div className="field">
        <label htmlFor="login">Staff number or email</label>
        <input className="input" id="login" name="login" autoComplete="username" autoCapitalize="characters" defaultValue={state?.fields?.login} required />
      </div>
      <div className="field">
        <label htmlFor="password">Password</label>
        <div className="input" style={{ padding: 0 }}>
          <input id="password" name="password" type={show ? "text" : "password"} autoComplete="current-password" required
            style={{ flex: 1, height: "100%", border: 0, background: "none", padding: "0 16px", fontSize: 16, minWidth: 0, outline: "none" }} />
          <button type="button" className="btn-text b t-sup" style={{ height: 44, border: 0, background: "none", cursor: "pointer", padding: "0 16px" }}
            onClick={() => setShow((s) => !s)} aria-pressed={show}>{show ? "Hide" : "Show"}</button>
        </div>
      </div>
      <button className="btn btn-filled btn-block" disabled={pending} style={{ marginTop: 4 }}>{pending ? "Signing in…" : "Sign in"}</button>
      <p className="help" style={{ textAlign: "center" }}>Forgot your password? Ask the HR office to reset it.</p>
    </form>
  );
}
