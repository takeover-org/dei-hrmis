import Link from "next/link";
import { Icon } from "@/components/Icon";

export const metadata = { title: "Not found" };

// Also shown when a record exists but is not this person's to see: the same answer either way.
export default function NotFound() {
  return (
    <div className="phone" style={{ paddingTop: 48, maxWidth: 480, minHeight: "auto" }}>
      <div className="content under">
        <section className="card empty">
          <span className="ring"><Icon name="alert" /></span>
          <h1 className="t-h2">We could not find that page</h1>
          <p className="muted">It may have moved, or it is not available to your account.</p>
          <Link className="btn btn-filled" href="/">Go to Home</Link>
        </section>
      </div>
    </div>
  );
}
