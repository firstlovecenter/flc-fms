"use client";

import { useRef, useState } from "react";
import {
  ArrowLeft, ArrowRight, Camera, CheckCircle2, Clock, KeyRound, Loader2, PackageCheck, PackageOpen, Phone, X,
} from "lucide-react";
import {
  lookupStoreroomBookings,
  submitStoreroomHandover,
  type PublicStoreroomBooking,
} from "@/actions/storeroom.actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

type Condition = "GOOD" | "DAMAGED" | "INCOMPLETE";
type Mode = "PICKUP" | "RETURN";

const CONDITIONS: { value: Condition; label: string }[] = [
  { value: "GOOD", label: "Good" },
  { value: "DAMAGED", label: "Damaged" },
  { value: "INCOMPLETE", label: "Incomplete" },
];

function fmt(iso: string) {
  return new Date(iso).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

export default function StoreroomHandoverFlow({ qrToken, storeroomName }: { qrToken: string; storeroomName: string }) {
  const [step, setStep] = useState<"phone" | "list" | "form" | "done">("phone");
  const [phone, setPhone] = useState("");
  const [token, setToken] = useState("");
  const [bookings, setBookings] = useState<PublicStoreroomBooking[]>([]);
  const [active, setActive] = useState<{ booking: PublicStoreroomBooking; mode: Mode } | null>(null);
  const [result, setResult] = useState<{ mode: Mode; accessCode: string | null; returnDueAt: string | null } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const res = await lookupStoreroomBookings({ qrToken, phone: phone.trim() });
    setLoading(false);
    if ("error" in res) { setError(res.error ?? "Something went wrong."); return; }
    setToken(res.token);
    setBookings(res.bookings);
    setStep("list");
  }

  function reset() {
    setStep("phone"); setActive(null); setResult(null); setError(null); setBookings([]); setToken("");
  }

  if (step === "phone") {
    return (
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="space-y-2 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[color-mix(in_oklab,var(--brand)_12%,transparent)]">
            <Phone size={24} className="text-[var(--brand)]" />
          </div>
          <h2 className="text-xl font-bold text-[var(--foreground)]">
            Collect or return items
          </h2>
          <p className="text-sm text-[var(--muted-foreground)]">Enter the phone number you used when booking.</p>
        </div>
        {error && <ErrorBox>{error}</ErrorBox>}
        <form onSubmit={handleLookup} className="space-y-4">
          <div>
            <Label htmlFor="sr-phone">Phone number</Label>
            <Input id="sr-phone" type="tel" inputMode="tel" autoComplete="tel" value={phone}
              onChange={(e) => setPhone(e.target.value)} placeholder="0201234567" required minLength={9} />
          </div>
          <Button type="submit" disabled={loading || phone.trim().length < 9} className="w-full gap-2">
            {loading ? <><Loader2 size={16} className="animate-spin" /> Looking up…</> : <>Find my booking <ArrowRight size={16} /></>}
          </Button>
        </form>
      </div>
    );
  }

  if (step === "list") {
    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-[var(--foreground)]">Your bookings</h2>
          <button type="button" onClick={reset} className="text-sm text-[var(--muted-foreground)] hover:text-[var(--foreground)]">Not you?</button>
        </div>
        {error && <ErrorBox>{error}</ErrorBox>}
        <div className="space-y-3">
          {bookings.map((b) => (
            <BookingCard key={b.id} booking={b} onStart={(mode) => { setError(null); setActive({ booking: b, mode }); setStep("form"); }} />
          ))}
        </div>
      </div>
    );
  }

  if (step === "form" && active) {
    return (
      <HandoverForm
        token={token}
        booking={active.booking}
        mode={active.mode}
        onBack={() => setStep("list")}
        onDone={(r) => { setResult({ mode: active.mode, ...r }); setStep("done"); }}
      />
    );
  }

  if (step === "done" && result) {
    return (
      <div className="mx-auto max-w-md space-y-6 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50">
          <CheckCircle2 size={28} className="text-emerald-700" />
        </div>
        <div className="space-y-1">
          <h2 className="text-xl font-bold text-[var(--foreground)]">
            {result.mode === "PICKUP" ? "Collection recorded" : "Return recorded"}
          </h2>
          <p className="text-sm text-[var(--muted-foreground)]">
            {result.mode === "PICKUP"
              ? "Use the code below to open the storeroom and collect your items."
              : "Use the code below to open the storeroom and put the items back."}
          </p>
        </div>

        {result.accessCode ? (
          <div className="rounded-2xl border border-[var(--border)] bg-[color-mix(in_oklab,var(--brand)_8%,transparent)] p-6">
            <p className="flex items-center justify-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">
              <KeyRound size={13} /> {storeroomName} door code
            </p>
            <p className="mt-2 font-mono text-4xl font-bold tracking-[0.25em] text-[var(--foreground)]">{result.accessCode}</p>
            <p className="mt-2 text-xs text-[var(--muted-foreground)]">We&apos;ve also sent it to you by SMS.</p>
          </div>
        ) : (
          <ErrorBox>This storeroom has no door code set up. Please contact the office to be let in.</ErrorBox>
        )}

        {result.mode === "PICKUP" && result.returnDueAt && (
          <p className="text-sm text-[var(--slate)]">
            Please return the items by <strong>{fmt(result.returnDueAt)}</strong> — scan the same QR code when you bring them back.
          </p>
        )}
        {result.mode === "RETURN" && (
          <p className="text-sm text-[var(--slate)]">
            A staff member will check the items. Your booking is closed once they confirm everything is in order.
          </p>
        )}
        <p className="text-xs text-[var(--muted-foreground)]">Please close the door properly when you leave.</p>
        <Button variant="outline" onClick={reset} className="w-full">Done</Button>
      </div>
    );
  }

  return null;
}

// ─── Booking card ───────────────────────────────────────────────────────────

function BookingCard({ booking: b, onStart }: { booking: PublicStoreroomBooking; onStart: (mode: Mode) => void }) {
  return (
    <div className="space-y-3 rounded-xl border border-[var(--border)] p-4">
      <div>
        <p className="font-semibold text-[var(--foreground)]">{b.title}</p>
        <p className="mt-0.5 flex items-center gap-1 text-xs text-[var(--muted-foreground)]">
          <Clock size={12} /> {fmt(b.startTime)} – {fmt(b.endTime)}
        </p>
      </div>
      <ul className="space-y-0.5 text-sm text-[var(--slate)]">
        {b.items.map((i) => <li key={i.itemId}>{i.quantity} × {i.name}</li>)}
      </ul>

      {b.state === "PICKUP_OPEN" && (
        <Button className="w-full gap-2" onClick={() => onStart("PICKUP")}><PackageOpen size={16} /> Collect items</Button>
      )}
      {b.state === "RETURN_OPEN" && (
        <>
          <p className={cn("text-xs", new Date(b.returnDueAt) < new Date() ? "font-semibold text-red-700" : "text-[var(--muted-foreground)]")}>
            {new Date(b.returnDueAt) < new Date() ? "Overdue — was due " : "Due back by "}{fmt(b.returnDueAt)}
          </p>
          <Button className="w-full gap-2" onClick={() => onStart("RETURN")}><PackageCheck size={16} /> Return items</Button>
        </>
      )}
      {b.state === "PICKUP_NOT_OPEN" && <Note>Collection opens {fmt(b.pickupOpensAt)}.</Note>}
      {b.state === "PICKUP_MISSED" && <Note>This booking has ended and the items were not collected. Please contact the office.</Note>}
      {b.state === "AWAITING_STAFF" && <Note>Returned — waiting for a staff member to check the items.</Note>}
      {b.state === "DONE" && <Note>Returned and checked. Thank you!</Note>}
    </div>
  );
}

// ─── Form ───────────────────────────────────────────────────────────────────

function HandoverForm({ token, booking, mode, onBack, onDone }: {
  token: string;
  booking: PublicStoreroomBooking;
  mode: Mode;
  onBack: () => void;
  onDone: (r: { accessCode: string | null; returnDueAt: string | null }) => void;
}) {
  const [name, setName] = useState("");
  const [lines, setLines] = useState(() =>
    booking.items.map((i) => ({ itemId: i.itemId, quantity: String(i.quantity), condition: "GOOD" as Condition })),
  );
  const [photos, setPhotos] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [remarks, setRemarks] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const isReturn = mode === "RETURN";
  const photosRequired = isReturn;

  function setLine(idx: number, patch: Partial<(typeof lines)[number]>) {
    setLines((prev) => prev.map((l, i) => (i === idx ? { ...l, ...patch } : l)));
  }

  async function handleFiles(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    setUploading(true);
    try {
      for (const file of Array.from(files).slice(0, 6 - photos.length)) {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("token", token);
        fd.append("bookingId", booking.id);
        const res = await fetch("/api/public/storeroom-upload", { method: "POST", body: fd });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body.error ?? "Upload failed");
        setPhotos((p) => [...p, body.url as string]);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (photosRequired && photos.length === 0) { setError("Please take at least one photo of the items."); return; }
    if (!confirmed) { setError("Please tick the confirmation box."); return; }
    setSubmitting(true);
    const res = await submitStoreroomHandover({
      token,
      bookingId: booking.id,
      type: mode,
      name: name.trim(),
      lines: lines.map((l) => ({ itemId: l.itemId, quantity: Math.max(0, parseInt(l.quantity, 10) || 0), condition: l.condition })),
      photos,
      remarks: remarks.trim() || undefined,
      confirmed: true,
    });
    setSubmitting(false);
    if ("error" in res) { setError(res.error ?? "Something went wrong."); return; }
    onDone({ accessCode: res.accessCode, returnDueAt: res.returnDueAt });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <button type="button" onClick={onBack} className="flex items-center gap-1 text-sm text-[var(--muted-foreground)] hover:text-[var(--foreground)]">
        <ArrowLeft size={14} /> Back
      </button>

      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-[var(--brand)]">{isReturn ? "Return items" : "Collect items"}</p>
        <h2 className="text-lg font-semibold text-[var(--foreground)]">{booking.title}</h2>
      </div>

      <section className="space-y-2">
        <Label htmlFor="sr-name">{isReturn ? "Name of person returning" : "Name of person collecting"}</Label>
        <Input id="sr-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Enter full name" required minLength={2} autoComplete="name" />
      </section>

      <section className="space-y-3">
        <h3 className="font-semibold text-[var(--foreground)]">Item details</h3>
        {booking.items.map((item, idx) => (
          <div key={item.itemId} className="space-y-3 rounded-xl border border-[var(--border)] p-4">
            <div className="flex items-baseline justify-between gap-2">
              <p className="font-medium text-[var(--foreground)]">{item.name}</p>
              <p className="text-xs text-[var(--muted-foreground)]">Booked: {item.quantity} {item.unit}</p>
            </div>
            <div>
              <Label htmlFor={`qty-${item.itemId}`}>{isReturn ? "Quantity returned" : "Quantity collected"}</Label>
              <Input id={`qty-${item.itemId}`} type="number" inputMode="numeric" min={0} value={lines[idx].quantity}
                onChange={(e) => setLine(idx, { quantity: e.target.value })} required />
            </div>
            <fieldset>
              <legend className="mb-1.5 text-sm font-medium text-[var(--slate)]">Condition of item</legend>
              <div className="grid grid-cols-3 gap-2">
                {CONDITIONS.map((c) => (
                  <label key={c.value} className={cn(
                    "flex cursor-pointer items-center justify-center rounded-lg border px-2 py-2 text-sm transition-colors",
                    lines[idx].condition === c.value
                      ? "border-[var(--foreground)] bg-[var(--secondary)] font-semibold text-[var(--foreground)]"
                      : "border-[var(--border)] text-[var(--slate)]",
                  )}>
                    <input type="radio" className="sr-only" name={`cond-${item.itemId}`} value={c.value}
                      checked={lines[idx].condition === c.value} onChange={() => setLine(idx, { condition: c.value })} />
                    {c.label}
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
        ))}
      </section>

      <section className="space-y-2">
        <Label>{isReturn ? "Photos of the items *" : "Photos of the items (optional)"}</Label>
        <p className="text-xs text-[var(--muted-foreground)]">
          {isReturn ? "Take a clear photo showing the items you are returning." : "A photo helps if anything was already damaged."}
        </p>
        <input ref={fileRef} type="file" accept="image/*" capture="environment" multiple className="hidden"
          onChange={(e) => handleFiles(e.target.files)} />
        {photos.length > 0 && (
          <div className="grid grid-cols-3 gap-2">
            {photos.map((url) => (
              <div key={url} className="relative aspect-square overflow-hidden rounded-lg border border-[var(--border)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`${url}?w=300&h=300&fit=crop`} alt="Item photo" className="h-full w-full object-cover" />
                <button type="button" aria-label="Remove photo" onClick={() => setPhotos((p) => p.filter((x) => x !== url))}
                  className="absolute right-1 top-1 rounded-full bg-card p-1 text-[var(--foreground)] shadow">
                  <X size={12} />
                </button>
              </div>
            ))}
          </div>
        )}
        {photos.length < 6 && (
          <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading}
            className="flex w-full flex-col items-center gap-1.5 rounded-xl border border-dashed border-[var(--border)] py-6 text-sm text-[var(--slate)] hover:bg-[var(--secondary)]">
            {uploading ? <Loader2 size={20} className="animate-spin" /> : <Camera size={20} />}
            {uploading ? "Uploading…" : photos.length ? "Add another photo" : "Take or attach a photo"}
          </button>
        )}
      </section>

      <section className="space-y-2">
        <Label htmlFor="sr-remarks">Additional remarks</Label>
        <Textarea id="sr-remarks" rows={3} value={remarks} onChange={(e) => setRemarks(e.target.value)}
          placeholder={isReturn ? "Anything staff should know about the items…" : "Any additional information about the items…"} />
      </section>

      <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[var(--border)] p-4">
        <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--foreground)]" />
        <span className="text-sm text-[var(--foreground)]">
          {isReturn
            ? "I confirm that I am returning the items listed above, in the condition described."
            : "I confirm that I am collecting the items listed above and will return them by the due time."}
        </span>
      </label>

      {error && <ErrorBox>{error}</ErrorBox>}

      <Button type="submit" className="w-full gap-2" disabled={submitting || uploading || !confirmed || name.trim().length < 2}>
        {submitting ? <><Loader2 size={16} className="animate-spin" /> Submitting…</> : <><KeyRound size={16} /> Submit and get door code</>}
      </Button>
      <p className="text-center text-xs text-[var(--muted-foreground)]">The date and time are recorded automatically.</p>
    </form>
  );
}

function ErrorBox({ children }: { children: React.ReactNode }) {
  return <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{children}</div>;
}

function Note({ children }: { children: React.ReactNode }) {
  return <p className="rounded-lg bg-[var(--secondary)] px-3 py-2 text-xs text-[var(--slate)]">{children}</p>;
}
