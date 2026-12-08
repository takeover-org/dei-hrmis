// One registry for the menu (laptop) and the tab bar (phone). Each role gets its own order, most used first.
// The laptop shows up to five words (four plus More); the phone up to four (three plus More).
// Server-side guards on each page enforce the same roles.
import type { Role } from "@/generated/prisma/enums";
import type { IconName } from "@/components/Icon";

export type NavItem = { href: string; label: string; icon: IconName };

const I = {
  home: { href: "/", label: "Home", icon: "home" },
  approvals: { href: "/approvals", label: "Approvals", icon: "approve" },
  leave: { href: "/leave", label: "Leave", icon: "calendar" },
  out: { href: "/out", label: "Out of office", icon: "out" },
  staff: { href: "/staff", label: "Staff", icon: "users" },
  attendance: { href: "/attendance", label: "Attendance", icon: "clock" },
  appraisals: { href: "/appraisals", label: "Appraisals", icon: "award" },
  recruitment: { href: "/recruitment", label: "Recruitment", icon: "briefcase" },
  me: { href: "/me", label: "Me", icon: "user" },
} satisfies Record<string, NavItem>;

export function navFor(roles: Role[]): NavItem[] {
  const has = (r: Role) => roles.includes(r);
  if (has("HR")) return [I.home, I.approvals, I.staff, I.attendance, I.leave, I.out, I.appraisals, I.recruitment, I.me];
  if (has("EXECUTIVE")) return [I.home, I.approvals, I.staff, I.attendance, I.leave, I.out, I.appraisals, I.recruitment, I.me];
  if (has("HEAD_OF_UNIT")) return [I.home, I.approvals, I.attendance, I.leave, I.out, I.appraisals, I.me];
  // everyone else: their appraisal sits under More, so the phone bar stays Home, Leave, Out of office
  return [I.home, I.leave, I.out, I.appraisals, I.me];
}

export function isCurrent(href: string, path: string) {
  return href === "/" ? path === "/" : path === href || path.startsWith(href + "/");
}
