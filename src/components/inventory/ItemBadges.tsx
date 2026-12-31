import { StatusBadge } from "@/components/ui/StatusBadge";

const CONDITION_MAP: Record<string, { label: string; classes: string }> = {
  EXCELLENT: { label: "Excellent", classes: "bg-emerald-50 text-emerald-700 border border-emerald-200" },
  GOOD:      { label: "Good",      classes: "bg-blue-50 text-blue-700 border border-blue-200" },
  FAIR:      { label: "Fair",      classes: "bg-amber-50 text-amber-700 border border-amber-200" },
  POOR:      { label: "Poor",      classes: "bg-red-50 text-red-700 border border-red-200" },
  DAMAGED:   { label: "Damaged",   classes: "bg-red-50 text-red-700 border border-red-200" },
  DISPOSED:  { label: "Disposed",  classes: "bg-foreground/5 text-muted-foreground border border-foreground/10" },
};

export function ConditionBadge({ condition }: { condition: string }) {
  const s = CONDITION_MAP[condition] ?? { label: condition, classes: "bg-foreground/5 text-muted-foreground border border-foreground/10" };
  return <span className={`text-[0.72rem] font-bold px-2 py-0.5 rounded-full ${s.classes}`}>{s.label}</span>;
}

export function ItemStatusBadge({ status }: { status: string }) {
  if (status === "IN_USE") return <StatusBadge status="CHECKED_OUT" label="In Use" />;
  if (status === "LOST")   return <StatusBadge status="FAILED" label="Lost" />;
  return <StatusBadge status={status} />;
}
