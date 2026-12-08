import Link from "next/link";
import { requireUser } from "@/lib/auth/dal";
import { navFor } from "@/lib/nav";
import { PageHead } from "@/components/PageHead";
import { Icon } from "@/components/Icon";
import { signOut } from "@/app/sign-in/actions";

export const metadata = { title: "More" };

// Every place that does not fit in the bar, then sign out. Every route is reachable from the bar or from here.
export default async function More() {
  const u = await requireUser();
  const items = navFor(u.roles).filter((i) => i.href !== "/");
  return (
    <main className="shell-main">
      <PageHead narrow title="More" sum={`${u.firstName} ${u.lastName}`} overlap={false} />
      <div className="wrap narrow">
        <div className="content under stack">
          <section className="card">
            {items.map((i) => (
              <Link key={i.href} className="row" href={i.href}>
                <span className="ini ic"><Icon name={i.icon} small /></span>
                <span className="grow title">{i.label}</span>
                <Icon name="right" className="chev" />
              </Link>
            ))}
          </section>
          <form action={signOut}><button className="btn btn-tonal btn-block">Sign out</button></form>
        </div>
      </div>
    </main>
  );
}
