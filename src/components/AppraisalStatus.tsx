import { STATUS_WORDS } from "@/lib/appraisal/rules";

const CLS: Record<string, string> = {
  PLANNING: "pill-plain", TARGETS_SENT: "pill-amber", TARGETS_AGREED: "pill-green", SELF_DONE: "pill-amber", RATED: "pill-amber", FILED: "pill-green",
};

export function AppraisalStatus({ status }: { status: keyof typeof STATUS_WORDS }) {
  return <span className={`pill ${CLS[status]}`}>{STATUS_WORDS[status]}</span>;
}
