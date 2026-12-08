"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { applyOutAction } from "../actions";
import { Icon } from "@/components/Icon";

export function OutForm({ today, goesTo, sendLabel, idempotencyKey }: { today: string; goesTo: string; sendLabel: string; idempotencyKey: string }) {
  const [state, action, pending] = useActionState(applyOutAction, undefined);
  const v = state?.values;
  const [kind, setKind] = useState(v?.kind ?? "FIELD_DUTY");
  const duty = kind === "FIELD_DUTY";
  return (
    <form action={action} noValidate>
      <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
      <div className="content under stack">
        {state?.error ? <p className="err-box" role="alert">Nothing was sent. {state.error}</p> : null}
        <fieldset className="card card-pad gap12" style={{ border: 0 }}>
          <legend className="t-row" style={{ float: "left", marginBottom: 12 }}>What is it</legend>
          <div className="opts" style={{ clear: "both" }}>
            <label className="opt"><input type="radio" name="kind" value="PERMISSION" checked={!duty} onChange={() => setKind("PERMISSION")} />Short permission<small>Back the same day</small></label>
            <label className="opt"><input type="radio" name="kind" value="FIELD_DUTY" checked={duty} onChange={() => setKind("FIELD_DUTY")} />Field duty<small>Official work away</small></label>
          </div>
        </fieldset>

        <section className="card card-pad gap12">
          <h2 className="t-row">Details</h2>
          <div className="field"><label htmlFor="place">Where</label><input className="input" id="place" name="place" maxLength={120} defaultValue={v?.place} placeholder={duty ? "For example: Mukono District Local Government" : "For example: Mulago Hospital"} required /></div>
          <div className="field"><label htmlFor="purpose">Why</label><input className="input" id="purpose" name="purpose" maxLength={300} defaultValue={v?.purpose} required /></div>
          <div className={duty ? "two" : undefined}>
            <div className="field"><label htmlFor="day">{duty ? "First day" : "Date"}</label><input className="input" type="date" id="day" name="day" min={today} defaultValue={v?.day ?? today} required /></div>
            {duty ? <div className="field"><label htmlFor="lastDay">Last day <span className="tag">If more than one</span></label><input className="input" type="date" id="lastDay" name="lastDay" min={today} defaultValue={v?.lastDay} /></div> : null}
          </div>
          <div className="two">
            <div className="field"><label htmlFor="leaveAt">Leaving</label><input className="input" type="time" id="leaveAt" name="leaveAt" defaultValue={v?.leaveAt ?? (duty ? "09:00" : "14:00")} required /></div>
            <div className="field"><label htmlFor="backAt">Back</label><input className="input" type="time" id="backAt" name="backAt" defaultValue={v?.backAt ?? (duty ? "17:00" : "16:00")} required /></div>
          </div>
        </section>

        <section className="card card-pad" style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <span className="ini ok"><Icon name="pin" small /></span>
          <p className="t-sup">Once approved, the register shows you as <b>{duty ? "On field duty" : "On permission"}</b>, not absent.</p>
        </section>

        <div className="footer-bar">
          <div style={{ display: "flex", gap: 10, flexDirection: "row-reverse" }}>
            <button className="btn btn-filled" style={{ flex: 2 }} disabled={pending}>{pending ? "Sending…" : sendLabel}</button>
            <Link className="btn btn-text only-desk" href="/out">Cancel</Link>
          </div>
          <p className="note">Goes to {goesTo}</p>
        </div>
      </div>
    </form>
  );
}
