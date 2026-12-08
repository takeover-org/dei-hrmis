import Link from "next/link";
import { Icon } from "./Icon";

/**
 * Phone: the dark header band (title at 28 px, one summary line). Laptop: page title on the left,
 * the page's action on the right. `overlap` lets the first card rise into the band on a phone.
 */
export function PageHead({
  title, sum, back, action, overlap = true, brand = false, narrow = false,
}: {
  title: string; sum?: React.ReactNode; back?: string; action?: React.ReactNode; overlap?: boolean; brand?: boolean; narrow?: boolean;
}) {
  return (
    <>
      <div className="only-phone">
        <div className="flag"><i /><i /><i /></div>
        <header className={`band${overlap ? "" : " flat"}`}>
          {back ? (
            <div className="rec-head" style={{ marginBottom: 12 }}>
              <Link className="round" href={back} aria-label="Back"><Icon name="back" /></Link>
            </div>
          ) : brand ? (
            <div className="band-top">
              <div className="who"><span className="plate"><img src="/dei-mark.png" alt="" /></span>Staff Portal</div>
            </div>
          ) : null}
          <h1 className="t-title">{title}</h1>
          {sum ? <p className="sum">{sum}</p> : null}
        </header>
      </div>
      <div className={`only-desk desk-head wrap${narrow ? " narrow" : ""}`}>
        <div className="page-head">
          <div>
            {back ? <Link href={back} className="t-sup muted" style={{ display: "inline-flex", gap: 6, alignItems: "center", marginBottom: 6 }}><Icon name="back" small />Back</Link> : null}
            <h1 className="t-page">{title}</h1>
            {sum ? <p className="muted" style={{ marginTop: 4 }}>{sum}</p> : null}
          </div>
          {action ? <div className="acts">{action}</div> : null}
        </div>
      </div>
    </>
  );
}
