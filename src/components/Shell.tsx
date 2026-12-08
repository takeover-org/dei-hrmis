"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "./Icon";

type Item = { href: string; label: string; icon: IconName; badge?: number };

function current(href: string, path: string) {
  return href === "/" ? path === "/" : path === href || path.startsWith(href + "/");
}

/** Laptop: dark top bar with up to five words. Phone: bottom tab bar, icon over a word. Same list. */
export function Shell({ items, initials, fullName, children }: { items: Item[]; initials: string; fullName: string; children: React.ReactNode }) {
  const path = usePathname();
  // a form or a single request takes the whole phone screen: its own actions replace the tab bar
  const hideTabs = /^\/(leave|out|appraisals)\/[^/]+$/.test(path) || /^\/recruitment\/.+/.test(path) || /^\/staff\/(new|[^/]+\/edit)$/.test(path);
  // laptop: up to five words (four plus More); phone: up to four (three plus More)
  const split = (max: number) => (items.length <= max ? { shown: items, more: [] as Item[] } : { shown: items.slice(0, max - 1), more: items.slice(max - 1) });
  const desk = split(5), phone = split(4);
  const moreItem = (hidden: Item[]): Item => ({ href: "/more", label: "More", icon: "more", badge: hidden.reduce((s, i) => s + (i.badge ?? 0), 0) || undefined });
  const deskItems = desk.more.length ? [...desk.shown, moreItem(desk.more)] : desk.shown;
  const phoneItems = phone.more.length ? [...phone.shown, moreItem(phone.more)] : phone.shown;
  const on = (href: string, hidden: Item[]) => current(href, path) || (href === "/more" && hidden.some((h) => current(h.href, path)));
  return (
    <>
      <div className="appbar-wrap">
        <header className="appbar">
          <Link className="brand" href="/">
            <span className="plate"><img src="/dei-mark.png" alt="" /></span>Staff Portal
          </Link>
          <span className="div" />
          <nav className="menu" aria-label="Main">
            {deskItems.map((i) => (
              <Link key={i.href} href={i.href} className={on(i.href, desk.more) ? "on" : undefined} aria-current={on(i.href, desk.more) ? "page" : undefined}>
                {i.label}
                {i.badge ? <span className="sr-only">, {i.badge} waiting</span> : null}
                {i.badge ? <span className="pill pill-onDark" style={{ marginLeft: 8 }} aria-hidden="true">{i.badge}</span> : null}
              </Link>
            ))}
          </nav>
          <div className="right">
            <Link className="me" href="/me" aria-label={`${fullName}, your account`}>{initials}</Link>
          </div>
        </header>
        <div className="flag"><i /><i /><i /></div>
      </div>
      {children}
      {!hideTabs && (
        <nav className="tabbar" aria-label="Main">
          {phoneItems.map((i) => (
            <Link key={i.href} href={i.href} className={`tab${on(i.href, phone.more) ? " on" : ""}`} aria-current={on(i.href, phone.more) ? "page" : undefined}>
              <Icon name={i.icon} />
              {i.label}
              {i.badge ? <span className="badge" aria-label={`${i.badge} waiting`}>{i.badge}</span> : null}
            </Link>
          ))}
        </nav>
      )}
    </>
  );
}
