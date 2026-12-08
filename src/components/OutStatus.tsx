const MAP: Record<string, [string, string]> = {
  SUBMITTED: ["Waiting", "pill-amber"],
  APPROVED: ["Approved", "pill-green"],
  RETURNED: ["Sent back", "pill-red"],
  CANCELLED: ["Withdrawn", "pill-plain"],
};

export function OutStatus({ status }: { status: string }) {
  const [word, cls] = MAP[status] ?? ["Unknown", "pill-plain"];
  return <span className={`pill ${cls}`}>{word}</span>;
}
