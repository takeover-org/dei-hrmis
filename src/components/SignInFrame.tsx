/** The sign-in screens' frame: the black brand panel (left on a laptop, a header band on a phone) and the card area. */
export function SignInFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="signin">
      <aside className="signin-brand">
        <div className="signin-marks">
          <span className="plate signin-plate"><img src="/coat-of-arms.png" alt="Coat of Arms of Uganda" /></span>
          <span className="plate signin-plate"><img src="/dei-mark.png" alt="Rebuilding Ethics and Integrity" /></span>
        </div>
        <div className="signin-words">
          <p className="signin-org">Directorate for Ethics and Integrity</p>
          <p className="signin-parent">Office of the President, Republic of Uganda</p>
          <h1 className="signin-title">Staff Portal</h1>
          <p className="signin-line">Leave, time out of the office, attendance and staff records, in one place.</p>
        </div>
        <div className="signin-flag" aria-hidden="true"><i /><i /><i /></div>
      </aside>
      <main className="signin-main">
        <div className="signin-card-wrap">{children}</div>
      </main>
    </div>
  );
}
