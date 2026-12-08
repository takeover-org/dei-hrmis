"use client";
import Link from "next/link";
import { useActionState } from "react";
import { saveStaff } from "./actions";

type Opt = { id: string; name: string };
export type StaffValues = Record<string, string>;

const ROLE_LABELS: [string, string][] = [["HEAD_OF_UNIT", "Head of Unit (recommends their team's requests)"], ["HR", "HR office (manages staff, approves leave)"], ["EXECUTIVE", "Permanent Secretary (sees everything)"], ["ADMIN", "System administrator"]];

export function StaffForm({ initial, roles, departments, units, people }: { initial: StaffValues; roles: string[]; departments: Opt[]; units: (Opt & { departmentId: string })[]; people: Opt[] }) {
  const [state, action, pending] = useActionState(saveStaff, undefined);
  const v = { ...initial, ...(state?.values ?? {}) };
  const editing = !!initial.id;
  if (state?.tempPassword) return (
    <div className="content under stack">
      <section className="card card-pad gap12" role="status">
        <p className="ok-box">{state.ok}</p>
        <p>Their temporary password is shown only now. Give it to them in person; they choose their own at first sign-in.</p>
        <p style={{ fontSize: 26, fontWeight: 800, letterSpacing: 1 }}>{state.tempPassword}</p>
        <p className="t-sup muted">They sign in with their staff number.</p>
        <Link className="btn btn-filled" href={`/staff?open=${state.staffId}`}>Open their record</Link>
      </section>
    </div>
  );
  const f = (name: string, label: string, opts: { type?: string; optional?: boolean; placeholder?: string } = {}) => (
    <div className="field"><label htmlFor={name}>{label}{opts.optional ? <span className="tag"> Optional</span> : null}</label>
      <input className="input" id={name} name={name} type={opts.type ?? "text"} defaultValue={v[name] ?? ""} placeholder={opts.placeholder} /></div>
  );
  const sel = (name: string, label: string, options: Opt[], optional = false) => (
    <div className="field"><label htmlFor={name}>{label}{optional ? <span className="tag"> Optional</span> : null}</label>
      <select className="input" id={name} name={name} defaultValue={v[name] ?? ""}><option value="">{optional ? "None" : "Choose"}</option>{options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></div>
  );
  return (
    <form action={action} noValidate>
      {editing ? <input type="hidden" name="id" value={initial.id} /> : null}
      {initial.applicantId ? <input type="hidden" name="applicantId" value={initial.applicantId} /> : null}
      <div className="content under stack">
        {state?.error ? <p className="err-box" role="alert">Nothing was saved. {state.error}</p> : null}
        {state?.ok && !state.tempPassword ? <p className="ok-box" role="status">{state.ok} <Link className="link" href={`/staff?open=${state.staffId}`}>Back to their record</Link></p> : null}
        <section className="card card-pad gap12">
          <h2 className="t-row">Person</h2>
          <div className="two">{f("firstName", "First name")}{f("lastName", "Last name")}</div>
          {f("otherNames", "Other names", { optional: true })}
          <div className="two">
            {sel("gender", "Gender", [{ id: "FEMALE", name: "Female" }, { id: "MALE", name: "Male" }])}
            {f("dateOfBirth", "Date of birth", { type: "date", optional: true })}
          </div>
          <div className="two">{f("phone", "Phone", { type: "tel", optional: true })}{f("email", "Email", { type: "email", optional: true })}</div>
          {f("address", "Home address", { optional: true })}
        </section>
        <section className="card card-pad gap12">
          <h2 className="t-row">Next of kin</h2>
          {f("nextOfKinName", "Name", { optional: true })}
          <div className="two">{f("nextOfKinRelation", "Relationship", { optional: true, placeholder: "For example: spouse" })}{f("nextOfKinPhone", "Phone", { type: "tel", optional: true })}</div>
        </section>
        <section className="card card-pad gap12">
          <h2 className="t-row">Job</h2>
          <div className="two">{f("staffNo", "Staff number", { placeholder: "DEI/0160" })}{f("machineUserId", "Fingerprint number", { optional: true, placeholder: "Their number on the machine" })}</div>
          {f("jobTitle", "Job title")}
          <div className="two">
            {sel("salaryScale", "Salary scale", ["U1", "U2", "U3", "U4", "U5", "U6", "U7", "U8"].map((s) => ({ id: s, name: s })))}
            {sel("terms", "Terms", [{ id: "PERMANENT", name: "Permanent" }, { id: "CONTRACT", name: "Contract" }, { id: "PROBATION", name: "Probation" }, { id: "TEMPORARY", name: "Temporary" }])}
          </div>
          <div className="two">{sel("departmentId", "Department", departments)}{sel("unitId", "Unit", units.map((u) => ({ id: u.id, name: `${u.name}` })), true)}</div>
          {sel("supervisorId", "Reports to", people, true)}
          <div className="two">{f("dateJoined", "Date of appointment", { type: "date" })}{f("confirmedOn", "Confirmed in service", { type: "date", optional: true })}</div>
          {f("contractEndsOn", "Contract ends (if on contract)", { type: "date", optional: true })}
        </section>
        <fieldset className="card card-pad gap12" style={{ border: 0 }}>
          <legend className="t-row" style={{ float: "left", marginBottom: 8 }}>What they can do in the portal</legend>
          <p className="t-sup muted" style={{ clear: "both" }}>Everyone can apply for leave and see their own record. Tick only what their job needs.</p>
          {ROLE_LABELS.map(([r, label]) => (
            <label key={r} style={{ display: "flex", gap: 12, alignItems: "center", minHeight: 44 }}>
              <input type="checkbox" name={`role_${r}`} defaultChecked={roles.includes(r)} style={{ width: 22, height: 22, accentColor: "var(--primary)" }} />{label}
            </label>
          ))}
        </fieldset>
        <div className="footer-bar">
          <div style={{ display: "flex", gap: 10, flexDirection: "row-reverse" }}>
            <button className="btn btn-filled" style={{ flex: 2 }} disabled={pending}>{pending ? "Saving…" : editing ? "Save changes" : "Add staff member"}</button>
            <Link className="btn btn-text" href={editing ? `/staff?open=${initial.id}` : "/staff"}>Cancel</Link>
          </div>
        </div>
      </div>
    </form>
  );
}
