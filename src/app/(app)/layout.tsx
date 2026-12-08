import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/dal";
import { navFor } from "@/lib/nav";
import { waitingFor } from "@/lib/leave/service";
import { outWaitingFor } from "@/lib/out/service";
import { appraisalsWaitingFor } from "@/lib/appraisal/service";
import { Shell } from "@/components/Shell";

// Every page here depends on who is signed in, so it renders per request (Next.js 16 "instant" opt-out).
export const instant = false;

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  if (user.mustChangePassword) redirect("/change-password");
  const [{ team, hr }, outs, apps] = await Promise.all([waitingFor(user), outWaitingFor(user), appraisalsWaitingFor(user)]);
  const waiting = team.length + hr.length + outs.length + apps.length;
  const items = navFor(user.roles).map((n) => ({ href: n.href, label: n.label, icon: n.icon, badge: n.href === "/approvals" && waiting ? waiting : undefined }));
  return (
    <Shell items={items} initials={`${user.firstName[0]}${user.lastName[0]}`} fullName={`${user.firstName} ${user.lastName}`}>
      {children}
    </Shell>
  );
}
