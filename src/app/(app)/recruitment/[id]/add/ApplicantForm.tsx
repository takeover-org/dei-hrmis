"use client";
import Link from "next/link";
import { useActionState } from "react";
import { addApplicantAction } from "../../actions";

export function ApplicantForm({ vacancyId }: { vacancyId: string }) {
  const [state, action, pending] = useActionState(addApplicantAction, undefined);
  const v = state?.values ?? {};
  return (
    <form action={action} noValidate>
      <input type="hidden" name="vacancyId" value={vacancyId} />
      <div className="content under stack">
        {state?.error ? <p className="err-box" role="alert">Nothing was saved. {state.error}</p> : null}
        <section className="card card-pad gap12">
          <h2 className="t-row">Applicant</h2>
          <div className="two">
            <div className="field"><label htmlFor="firstName">First name</label><input className="input" id="firstName" name="firstName" maxLength={60} defaultValue={v.firstName} /></div>
            <div className="field"><label htmlFor="lastName">Last name</label><input className="input" id="lastName" name="lastName" maxLength={60} defaultValue={v.lastName} /></div>
          </div>
          <div className="field"><label htmlFor="gender">Gender</label>
            <select className="input" id="gender" name="gender" defaultValue={v.gender ?? ""}><option value="" disabled>Choose</option><option value="FEMALE">Female</option><option value="MALE">Male</option></select></div>
          <div className="two">
            <div className="field"><label htmlFor="phone">Phone <span className="tag">Optional</span></label><input className="input" id="phone" name="phone" type="tel" defaultValue={v.phone} /></div>
            <div className="field"><label htmlFor="email">Email <span className="tag">Optional</span></label><input className="input" id="email" name="email" type="email" defaultValue={v.email} /></div>
          </div>
          <div className="field"><label htmlFor="qualification">Highest qualification</label><input className="input" id="qualification" name="qualification" maxLength={200} defaultValue={v.qualification} placeholder="For example: Bachelor of Laws, Makerere University" /></div>
          <div className="field"><label htmlFor="cv">CV or application letter <span className="tag">Optional · PDF, JPG or PNG, up to 10 MB</span></label><input className="input" style={{ paddingTop: 13 }} id="cv" name="cv" type="file" accept="application/pdf,image/jpeg,image/png" /></div>
          <div className="field"><label htmlFor="note">Note <span className="tag">Optional</span></label><input className="input" id="note" name="note" maxLength={500} defaultValue={v.note} /></div>
        </section>
        <div className="footer-bar">
          <div style={{ display: "flex", gap: 10, flexDirection: "row-reverse" }}>
            <button className="btn btn-filled" style={{ flex: 2 }} disabled={pending}>{pending ? "Saving…" : "Add applicant"}</button>
            <Link className="btn btn-text only-desk" href={`/recruitment/${vacancyId}`}>Cancel</Link>
          </div>
        </div>
      </div>
    </form>
  );
}
