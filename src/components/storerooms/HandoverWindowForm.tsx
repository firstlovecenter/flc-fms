"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { updateBookingHandoverWindow } from "@/actions/storeroom.actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** ISO → value for <input type="datetime-local"> in the browser's timezone. */
function toLocalInput(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Per-booking override of when collection opens and when the return is due. */
export default function HandoverWindowForm({ bookingId, pickupOpensAt, returnDueAt }: {
  bookingId: string;
  pickupOpensAt: string | null;
  returnDueAt: string | null;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [opens, setOpens] = useState(toLocalInput(pickupOpensAt));
  const [due, setDue] = useState(toLocalInput(returnDueAt));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hasOverride = Boolean(pickupOpensAt || returnDueAt);

  async function save(values: { opens: string; due: string }) {
    setError(null);
    setSaving(true);
    const res = await updateBookingHandoverWindow({
      bookingId,
      pickupOpensAt: values.opens ? new Date(values.opens).toISOString() : null,
      returnDueAt: values.due ? new Date(values.due).toISOString() : null,
    });
    setSaving(false);
    if ("error" in res) { setError(res.error ?? "Something went wrong."); return; }
    setOpen(false);
    router.refresh();
  }

  if (!open) {
    return (
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button size="sm" variant="outline" onClick={() => setOpen(true)}>Change collection / return times</Button>
        {hasOverride && <span className="text-xs text-[var(--muted-foreground)]">Custom times set for this booking</span>}
      </div>
    );
  }

  return (
    <div className="mt-3 space-y-3 rounded-xl border border-[var(--border)] p-4">
      <p className="text-xs text-[var(--muted-foreground)]">Leave a field empty to use the storeroom&apos;s default.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="hw-opens">Collection opens</Label>
          <Input id="hw-opens" type="datetime-local" value={opens} onChange={(e) => setOpens(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="hw-due">Return due</Label>
          <Input id="hw-due" type="datetime-local" value={due} onChange={(e) => setDue(e.target.value)} />
        </div>
      </div>
      {error && <p className="text-sm text-red-700">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={() => save({ opens, due })} disabled={saving}>{saving ? "Saving…" : "Save"}</Button>
        {hasOverride && (
          <Button size="sm" variant="outline" onClick={() => save({ opens: "", due: "" })} disabled={saving}>Use defaults</Button>
        )}
        <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
      </div>
    </div>
  );
}
