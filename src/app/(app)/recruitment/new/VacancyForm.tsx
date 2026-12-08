"use client";
import Link from "next/link";
import { useActionState } from "react";
import { createVacancyAction } from "../actions";

const SCALES = ["U1", "U2", "U3", "U4", "U5", "U6", "U7", "U8"];

export function VacancyForm({ departments, today }: { departments: { id: string; name: string }[]; today: string }) {
  const [state, action, pending] = useActionState(createVacancyAction, undefined);
  const v = state?.values ?? {};
  return (
    <form action={action} noValidate>
      <div className="content under stack">
        {state?.error ? <p className="err-box" role="alert">Nothing was saved. {state.error}</p> : null}
        <section className="card card-pad gap12">
          <h2 className="t-row">The post</h2>
          <div className="field"><label htmlFor="title">Job title</label><input className="input" id="title" name="title" maxLength={120} defaultValue={v.title} placeholder="For example: Ethics Officer" /></div>
          <div className="field"><label htmlFor="departmentId">Department</label>
            <select className="input" id="departmentId" name="departmentId" defaultValue={v.departmentId ?? ""}><option value="" disabled>Choose</option>{departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></div>
          <div className="two">
            <div className="field"><label htmlFor="salaryScale">Salary scale</label>
              <select className="input" id="salaryScale" name="salaryScale" defaultValue={v.salaryScale ?? ""}><option value="" disabled>Choose</option>{SCALES.map((s) => <option key={s} value={s}>{s}</option>)}</select></div>
            <div className="field"><label htmlFor="terms">Terms</label>
              <select className="input" id="terms" name="terms" defaultValue={v.terms ?? "PERMANENT"}>
                <option value="PERMANENT">Permanent</option><option value="CONTRACT">Contract</option><option value="PROBATION">Probation</option><option value="TEMPORARY">Temporary</option>
              </select></div>
          </div>
          <div className="two">
            <div className="field"><label htmlFor="posts">Number of posts</label><input className="input" id="posts" name="posts" type="number" min={1} max={20} defaultValue={v.posts ?? "1"} /></div>
            <div className="field"><label htmlFor="closesOn">Applications close</label><input className="input" id="closesOn" name="closesOn" type="date" min={today} defaultValue={v.closesOn} /></div>
          </div>
          <div className="field"><label htmlFor="notes">Notes <span className="tag">Optional</span></label><textarea className="input" id="notes" name="notes" maxLength={1000} defaultValue={v.notes} placeholder="For example: advertised in the New Vision on 3 December; minimum qualification" /></div>
        </section>
        <div className="footer-bar">
          <div style={{ display: "flex", gap: 10, flexDirection: "row-reverse" }}>
            <button className="btn btn-filled" style={{ flex: 2 }} disabled={pending}>{pending ? "Saving…" : "Add vacancy"}</button>
            <Link className="btn btn-text only-desk" href="/recruitment">Cancel</Link>
          </div>
        </div>
      </div>
    </form>
  );
}
