"use client";
import Link from "next/link";
import { useActionState, useMemo, useState } from "react";
import { applyAction } from "../actions";
import { countWorkingDays, lastDayBefore } from "@/lib/leave/rules";
import { addDays, isYmd } from "@/lib/dates";

type Option = { code: string; name: string; hint: string; leftByYear: Record<string, number | null> };

export function ApplyForm(props: {
  options: Option[]; people: { id: string; name: string }[]; holidays: string[]; today: string;
  goesTo: string; sendLabel: string; idempotencyKey: string;
}) {
  const [state, action, pending] = useActionState(applyAction, undefined);
  const v = state?.values;
  const [type, setType] = useState(v?.typeCode ?? props.options[0]?.code ?? "");
  const [first, setFirst] = useState(v?.firstDay ?? "");
  const [back, setBack] = useState(v?.returnDay ?? "");
  const holidays = useMemo(() => new Set(props.holidays), [props.holidays]);
  const chosen = props.options.find((o) => o.code === type);

  const days = useMemo(() => {
    if (!isYmd(first) || !isYmd(back) || back <= first) return null;
    return countWorkingDays(first, lastDayBefore(back, holidays), holidays);
  }, [first, back, holidays]);
  const left = chosen?.leftByYear[(first || props.today).slice(0, 4)] ?? null; // the year of the leave, not today
  const leftAfter = left != null && days != null ? left - days : null;
  const tooMany = leftAfter != null && leftAfter < 0;

  return (
    <form action={action} noValidate>
      <input type="hidden" name="idempotencyKey" value={props.idempotencyKey} />
      <div className="content under stack">
        {state?.error ? <p className="err-box" role="alert">Nothing was sent. {state.error}</p> : null}

        <fieldset className="card card-pad gap12" style={{ border: 0 }}>
          <legend className="t-row" style={{ float: "left", marginBottom: 12 }}>Type of leave</legend>
          <div className="opts" style={{ clear: "both" }}>
            {props.options.map((o) => (
              <label key={o.code} className="opt">
                <input type="radio" name="typeCode" value={o.code} checked={type === o.code} onChange={() => setType(o.code)} />
                {o.name}<small>{o.hint}</small>
              </label>
            ))}
          </div>
        </fieldset>

        <section className="card card-pad gap12">
          <h2 className="t-row">When</h2>
          <div className="two">
            <div className="field">
              <label htmlFor="firstDay">First day off</label>
              <input className="input" type="date" id="firstDay" name="firstDay" value={first} min={type === "SICK" ? addDays(props.today, -30) : props.today}
                onChange={(e) => { setFirst(e.target.value); if (back && e.target.value >= back) setBack(""); }} required />
            </div>
            <div className="field">
              <label htmlFor="returnDay">Back at work</label>
              <input className="input" type="date" id="returnDay" name="returnDay" value={back} min={first ? addDays(first, 1) : props.today} onChange={(e) => setBack(e.target.value)} required />
            </div>
          </div>
          {days != null ? (
            <div aria-live="polite" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, background: tooMany ? "var(--red-bg)" : "var(--tonal)", color: tooMany ? "var(--red)" : "var(--tonal-ink)", borderRadius: "var(--r-control)", padding: "12px 14px" }}>
              <span className="b">{days} working {days === 1 ? "day" : "days"}</span>
              {leftAfter != null ? <span className="t-sup">{tooMany ? `Only ${left} days left in ${first.slice(0, 4)}` : `${leftAfter} days left in ${first.slice(0, 4)} after this`}</span> : null}
            </div>
          ) : (
            <p className="help">Weekends and public holidays are not counted.</p>
          )}
        </section>

        <section className="card card-pad gap12">
          <h2 className="t-row">While you are away</h2>
          <div className="field">
            <label htmlFor="coverStaffId">Who will cover your work <span className="tag">Optional</span></label>
            <select className="input" id="coverStaffId" name="coverStaffId" defaultValue={v?.coverStaffId ?? ""}>
              <option value="">Choose a colleague</option>
              {props.people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="note">Note for whoever approves <span className="tag">Optional</span></label>
            <textarea className="input" id="note" name="note" maxLength={500} defaultValue={v?.note ?? ""} placeholder="Anything they should know" />
          </div>
        </section>

        <div className="footer-bar">
          <div className="only-desk" style={{ display: "flex", gap: 10, justifyContent: "flex-end" }} />
          <div style={{ display: "flex", gap: 10, flexDirection: "row-reverse" }}>
            <button className="btn btn-filled" style={{ flex: 2 }} disabled={pending || tooMany || days === 0}>
              {pending ? "Sending…" : days ? `${props.sendLabel} · ${days} ${days === 1 ? "day" : "days"}` : props.sendLabel}
            </button>
            <Link className="btn btn-text only-desk" href="/">Cancel</Link>
          </div>
          <p className="note">Goes to {props.goesTo}</p>
        </div>
      </div>
    </form>
  );
}
