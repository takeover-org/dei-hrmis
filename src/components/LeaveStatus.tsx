// Every status maps to a plain word on a tint; no codes on screen.
const MAP: Record<string, [string, string]> = {
  SUBMITTED: ["With Head of Unit", "pill-amber"],
  RECOMMENDED: ["With HR office", "pill-amber"],
  APPROVED: ["Approved", "pill-green"],
  RETURNED: ["Sent back", "pill-red"],
  CANCELLED: ["Withdrawn", "pill-plain"],
};

export const statusWord = (s: string) => MAP[s]?.[0] ?? "Unknown";

export function LeaveStatus({ status, mine }: { status: string; mine?: boolean }) {
  const [word, cls] = MAP[status] ?? ["Unknown", "pill-plain"];
  return <span className={`pill ${cls}`}>{mine && (status === "SUBMITTED" || status === "RECOMMENDED") ? "Waiting" : word}</span>;
}
