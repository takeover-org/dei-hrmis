"use client";
import Link from "next/link";
import { useActionState } from "react";
import { giveCodeAction } from "./actions";
import { signOut } from "../sign-in/actions";

export function TwoStepForm({ firstName, setup }: { firstName: string; setup?: { qr: string; key: string; link: string } }) {
  const [state, action, pending] = useActionState(giveCodeAction, undefined);

  if (state?.recoveryCodes) return (
    <section className="card card-pad gap12" role="status">
      <p className="ok-box">Two-step sign-in is on.</p>
      <h2 className="t-h2">Keep these recovery codes</h2>
      <p className="t-sup">If you lose your phone, each code lets you in once. Write them down, or print this page, and keep them somewhere safe. They are shown only now.</p>
      <ol className="codes" aria-label="Recovery codes">
        {state.recoveryCodes.map((c) => <li key={c}>{c}</li>)}
      </ol>
      <Link className="btn btn-filled btn-block" href={state.next ?? "/"}>I have kept them. Continue</Link>
    </section>
  );

  if (state?.usedRecovery) return (
    <section className="card card-pad gap12" role="status">
      <p className="ok-box">You are signed in with a recovery code.</p>
      <p>{state.left === 0 ? "That was your last recovery code." : `You have ${state.left} recovery ${state.left === 1 ? "code" : "codes"} left.`} If you have lost your phone, ask the HR office or the system administrator to reset your two-step sign-in, then set it up again on your new phone.</p>
      <Link className="btn btn-filled btn-block" href={state.next ?? "/"}>Continue</Link>
    </section>
  );

  if (state?.signedOut) return (
    <section className="card card-pad gap12">
      <p className="err-box" role="alert">{state.error}</p>
      <Link className="btn btn-filled btn-block" href="/sign-in">Sign in again</Link>
    </section>
  );

  return (
    <form action={action} className="card card-pad gap12" noValidate>
      <div className="gap8">
        <h2 className="t-h2">{setup ? "Set up two-step sign-in" : "Enter your code"}</h2>
        <p className="t-sup muted">
          {setup
            ? `Welcome, ${firstName}. Your account can open staff records, so it needs a code from your phone as well as your password. This takes two minutes, once.`
            : "Open the authenticator app on your phone and type the six numbers shown for DEI Staff Portal."}
        </p>
      </div>
      {setup ? (
        <ol className="setup-steps">
          <li>On your phone, install <b>Google Authenticator</b> or <b>Microsoft Authenticator</b> (free, from the Play Store or App Store).</li>
          <li>In the app, tap <b>+</b>, then <b>Scan a QR code</b>, and point the phone at this square.
            {/* on a phone the QR code is on the same screen, so offer to open the app directly */}
            <a className="btn btn-tonal only-phone" href={setup.link}>Add to the authenticator app on this phone</a>
            <span className="qr" role="img" aria-label="QR code for your authenticator app" dangerouslySetInnerHTML={{ __html: setup.qr }} />
            <span className="t-sup muted">Can&apos;t scan? Choose <b>Enter a setup key</b> and type: <span className="setup-key" data-testid="setup-key">{setup.key}</span></span>
          </li>
          <li>Type the six numbers the app now shows.</li>
        </ol>
      ) : null}
      {state?.error ? <p className="err-box" role="alert">{state.error}</p> : null}
      <div className="field">
        <label htmlFor="code">{setup ? "Six-number code" : "Code"}</label>
        <input className="input code-input" id="code" name="code" inputMode={setup ? "numeric" : "text"} autoComplete="one-time-code" maxLength={20} autoFocus required aria-describedby="code-help" />
        <p className="help" id="code-help">{setup ? "The numbers change every 30 seconds. Any current one works." : "Lost your phone? Type one of your recovery codes instead."}</p>
      </div>
      <button className="btn btn-filled btn-block" disabled={pending}>{pending ? "Checking…" : setup ? "Turn on and continue" : "Continue"}</button>
      <button className="btn btn-text btn-block" formAction={signOut} formNoValidate>Not you? Sign out</button>
    </form>
  );
}
