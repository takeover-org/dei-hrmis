import Link from "next/link";
import { Icon } from "@/components/Icon";

export const metadata = { title: "Not allowed" };

export default function NotAllowed() {
  return (
    <div className="phone" style={{ paddingTop: 48, maxWidth: 480 }}>
      <div className="content under">
        <section className="card empty">
          <span className="ring"><Icon name="alert" /></span>
          <h1 className="t-h2">This page is not for your role</h1>
          <p className="muted">If you need it for your work, ask the HR office to add the right role to your account.</p>
          <Link className="btn btn-filled" href="/">Go to Home</Link>
        </section>
      </div>
    </div>
  );
}
