"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Minus, Plus, Search } from "lucide-react";
import { createStaffItemBooking } from "@/actions/bookable-items.actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export interface StaffBookableItem {
  id: string;
  name: string;
  unit: string;
  stock: number;
  staffOnly: boolean;
  storeroom: string | null;
}

export default function StaffItemBookingForm({ items }: { items: StaffBookableItem[] }) {
  const router = useRouter();
  const [qty, setQty] = useState<Record<string, number>>({});
  const [query, setQuery] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? items.filter((i) => i.name.toLowerCase().includes(q) || i.storeroom?.toLowerCase().includes(q)) : items;
  }, [items, query]);
  const selected = items.filter((i) => (qty[i.id] ?? 0) > 0);

  function change(id: string, delta: number, max: number) {
    setQty((p) => ({ ...p, [id]: Math.min(max, Math.max(0, (p[id] ?? 0) + delta)) }));
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    if (selected.length === 0) { setError("Add at least one item."); return; }
    const fd = new FormData(e.currentTarget);
    const start = new Date(String(fd.get("startTime") ?? ""));
    const end = new Date(String(fd.get("endTime") ?? ""));
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) { setError("Enter both dates."); return; }
    setSaving(true);
    const res = await createStaffItemBooking({
      title: String(fd.get("title") ?? ""),
      department: String(fd.get("department") ?? "") || undefined,
      contactName: String(fd.get("contactName") ?? ""),
      contactPhone: String(fd.get("contactPhone") ?? ""),
      startTime: start,
      endTime: end,
      notes: String(fd.get("notes") ?? "") || undefined,
      lines: selected.map((i) => ({ itemId: i.id, quantity: qty[i.id] })),
    });
    setSaving(false);
    if ("error" in res) { setError(res.error); return; }
    router.push(`/bookings/${res.bookingId}`);
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Label htmlFor="ib-title">What are the items for? *</Label>
          <Input id="ib-title" name="title" required minLength={2} placeholder="e.g. Christmas decoration setup" />
        </div>
        <div>
          <Label htmlFor="ib-dept">Department / office</Label>
          <Input id="ib-dept" name="department" placeholder="e.g. Events, Media, Administration" />
        </div>
        <div />
        <div>
          <Label htmlFor="ib-name">Person collecting *</Label>
          <Input id="ib-name" name="contactName" required minLength={2} placeholder="Full name" />
        </div>
        <div>
          <Label htmlFor="ib-phone">Their phone number *</Label>
          <Input id="ib-phone" name="contactPhone" type="tel" required minLength={9} placeholder="0201234567" />
          <p className="mt-1 text-xs text-[var(--muted-foreground)]">They enter this number at the storeroom QR code.</p>
        </div>
        <div>
          <Label htmlFor="ib-start">Needed from *</Label>
          <Input id="ib-start" name="startTime" type="datetime-local" required />
        </div>
        <div>
          <Label htmlFor="ib-end">Returned by *</Label>
          <Input id="ib-end" name="endTime" type="datetime-local" required />
        </div>
      </div>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold text-[var(--foreground)]">Items {selected.length > 0 && <span className="text-sm font-normal text-[var(--muted-foreground)]">· {selected.length} selected</span>}</h3>
          <div className="relative w-full sm:w-64">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)]" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search items" className="pl-8" />
          </div>
        </div>
        <div className="max-h-[420px] divide-y divide-[var(--border)] overflow-y-auto rounded-xl border border-[var(--border)]">
          {visible.length === 0 && <p className="px-4 py-6 text-center text-sm text-[var(--muted-foreground)]">No items match.</p>}
          {visible.map((i) => {
            const n = qty[i.id] ?? 0;
            return (
              <div key={i.id} className={cn("flex items-center justify-between gap-3 px-4 py-2.5", n > 0 && "bg-[var(--secondary)]")}>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-[var(--foreground)]">{i.name}</p>
                  <p className="text-xs text-[var(--muted-foreground)]">
                    {i.storeroom ?? "No storeroom"} · {i.stock} {i.unit} in stock{i.staffOnly ? " · staff only" : ""}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <Button type="button" size="icon" variant="outline" className="h-8 w-8" onClick={() => change(i.id, -1, i.stock)} disabled={n === 0} aria-label={`Fewer ${i.name}`}>
                    <Minus size={13} />
                  </Button>
                  <span className="w-7 text-center text-sm font-semibold tabular-nums text-[var(--foreground)]">{n}</span>
                  <Button type="button" size="icon" variant="outline" className="h-8 w-8" onClick={() => change(i.id, 1, i.stock)} disabled={n >= i.stock} aria-label={`More ${i.name}`}>
                    <Plus size={13} />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
        <p className="text-xs text-[var(--muted-foreground)]">Availability for your dates is checked when you submit.</p>
      </section>

      <div>
        <Label htmlFor="ib-notes">Notes</Label>
        <Textarea id="ib-notes" name="notes" rows={2} placeholder="Anything the storeroom team should know" />
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="flex gap-3">
        <Button type="submit" disabled={saving} className="flex-1 gap-2">
          {saving && <Loader2 size={15} className="animate-spin" />} Book items
        </Button>
        <Button type="button" variant="outline" onClick={() => router.back()}>Cancel</Button>
      </div>
    </form>
  );
}
