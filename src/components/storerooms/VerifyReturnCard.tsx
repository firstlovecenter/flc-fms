"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, Loader2 } from "lucide-react";
import { verifyStoreroomReturn } from "@/actions/storeroom.actions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import HandoverPhotos from "./HandoverPhotos";

type Condition = "GOOD" | "DAMAGED" | "INCOMPLETE";

export interface VerifyHandover {
  id: string;
  bookingId: string;
  bookingTitle: string;
  storeroomName: string;
  name: string;
  createdAt: string;
  remarks: string | null;
  photos: string[];
  reportedIssue: boolean;
  lines: { id: string; name: string; expectedQuantity: number; quantity: number; condition: Condition }[];
}

const LABEL: Record<Condition, string> = { GOOD: "Good", DAMAGED: "Damaged", INCOMPLETE: "Incomplete" };

/** Staff confirm they physically received and checked a returned set of items. */
export default function VerifyReturnCard({ handover: h, canVerify }: { handover: VerifyHandover; canVerify: boolean }) {
  const router = useRouter();
  const [conditions, setConditions] = useState<Record<string, Condition>>(
    () => Object.fromEntries(h.lines.map((l) => [l.id, l.condition])),
  );
  const [note, setNote] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasIssue = Object.values(conditions).some((c) => c !== "GOOD");

  async function submit() {
    setError(null);
    setSaving(true);
    const res = await verifyStoreroomReturn({
      handoverId: h.id,
      lines: h.lines.map((l) => ({ lineId: l.id, staffCondition: conditions[l.id] })),
      note: note.trim() || undefined,
      confirmed: true,
    });
    setSaving(false);
    if ("error" in res) { setError(res.error ?? "Something went wrong."); return; }
    router.refresh();
  }

  return (
    <div className="space-y-3 rounded-xl border border-[var(--border)] p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <Link href={`/bookings/${h.bookingId}`} className="font-semibold text-[var(--foreground)] hover:underline">{h.bookingTitle}</Link>
        <span className="text-xs text-[var(--muted-foreground)]">
          {h.storeroomName} · {new Date(h.createdAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
        </span>
      </div>
      <p className="text-sm text-[var(--slate)]">Returned by <strong className="font-medium">{h.name}</strong></p>
      {h.reportedIssue && (
        <p className="flex items-center gap-1.5 text-xs font-semibold text-red-700"><AlertTriangle size={13} /> The booker reported a problem</p>
      )}
      {h.remarks && <p className="rounded-lg bg-[var(--secondary)] px-3 py-2 text-sm text-[var(--slate)]">“{h.remarks}”</p>}
      <HandoverPhotos photos={h.photos} />

      <div className="space-y-2">
        {h.lines.map((l) => (
          <div key={l.id} className="rounded-lg border border-[var(--border)] p-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
              <span className="font-medium text-[var(--foreground)]">{l.name}</span>
              <span className={cn("text-xs", l.quantity < l.expectedQuantity ? "font-semibold text-red-700" : "text-[var(--muted-foreground)]")}>
                {l.quantity}/{l.expectedQuantity} returned · booker says {LABEL[l.condition].toLowerCase()}
              </span>
            </div>
            {canVerify && (
              <div className="mt-2 grid grid-cols-3 gap-1.5">
                {(Object.keys(LABEL) as Condition[]).map((c) => (
                  <button key={c} type="button" onClick={() => setConditions((p) => ({ ...p, [l.id]: c }))}
                    className={cn(
                      "rounded-md border px-2 py-1.5 text-xs transition-colors",
                      conditions[l.id] === c
                        ? c === "GOOD" ? "border-emerald-600 bg-emerald-50 font-semibold text-emerald-700" : "border-red-600 bg-red-50 font-semibold text-red-700"
                        : "border-[var(--border)] text-[var(--slate)]",
                    )}>
                    {LABEL[c]}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {canVerify && (
        <>
          <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)}
            placeholder={hasIssue ? "What is wrong? (required detail helps the manager follow up)" : "Notes (optional)"} />
          <label className="flex cursor-pointer items-start gap-2 text-sm text-[var(--foreground)]">
            <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--foreground)]" />
            I confirm that I have physically received and checked the items listed above.
          </label>
          {error && <p className="text-sm text-red-700">{error}</p>}
          <Button onClick={submit} disabled={!confirmed || saving || (hasIssue && note.trim().length < 3)}
            variant={hasIssue ? "destructive" : "default"} className="w-full gap-2">
            {saving && <Loader2 size={14} className="animate-spin" />}
            {hasIssue ? "Confirm and flag problem" : "Confirm return"}
          </Button>
        </>
      )}
    </div>
  );
}
