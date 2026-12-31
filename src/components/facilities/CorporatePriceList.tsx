"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";
import { saveCorporatePrices } from "@/actions/corporate.actions";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

type Venue = {
  id: string;
  name: string;
  capacity: number;
  price: number | null;
  offered: boolean;
  slotCount: number;
};

type Draft = { price: string; offered: boolean };

const TH = "px-4 py-2.5 text-left text-xs font-medium text-[var(--muted-foreground)] whitespace-nowrap";
const TD = "px-4 py-3 align-middle";

/** 1500 stays 1500; 2500.5 reads 2500.50. */
const priceText = (price: number) => (Number.isInteger(price) ? String(price) : price.toFixed(2));

const asDraft = (venue: Venue): Draft => ({
  price: venue.price ? priceText(venue.price) : "",
  offered: venue.offered,
});

/** The price typed in, null when empty, or undefined when it is not a usable price. */
function parsePrice(text: string): number | null | undefined {
  const value = text.replaceAll(",", "").trim();
  if (!value) return null;
  return /^\d{1,8}(\.\d{1,2})?$/.test(value) && Number(value) > 0 ? Number(value) : undefined;
}

function problemWith(draft: Draft): string | null {
  const price = parsePrice(draft.price);
  if (price === undefined) return "Enter an amount above 0, like 1500 or 1500.50.";
  if (draft.offered && price === null) return "Set a donation first.";
  return null;
}

export default function CorporatePriceList({ venues }: { venues: Venue[] }) {
  const router = useRouter();
  /** Only what staff have touched; everything else shows what is saved. */
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const draftOf = (venue: Venue) => drafts[venue.id] ?? asDraft(venue);
  const changed = venues.filter((venue) => {
    const draft = draftOf(venue);
    return draft.offered !== venue.offered || parsePrice(draft.price) !== (venue.price || null);
  });
  const hasProblem = changed.some((venue) => problemWith(draftOf(venue)));

  function edit(venue: Venue, patch: Partial<Draft>) {
    setMessage(null);
    setDrafts((current) => ({ ...current, [venue.id]: { ...asDraft(venue), ...current[venue.id], ...patch } }));
  }

  /** A first price means the venue is ready to offer, so the switch follows it. */
  function editPrice(venue: Venue, price: string) {
    const firstPrice = venue.price === null && !parsePrice(draftOf(venue).price);
    edit(venue, firstPrice && parsePrice(price) ? { price, offered: true } : { price });
  }

  function save(event: React.FormEvent) {
    event.preventDefault();
    if (hasProblem || changed.length === 0) return;
    startTransition(async () => {
      try {
        const result = await saveCorporatePrices(
          changed.map((venue) => {
            const draft = draftOf(venue);
            return { facilityId: venue.id, price: parsePrice(draft.price) ?? null, offered: draft.offered };
          }),
        );
        if ("error" in result) {
          setMessage({ type: "error", text: result.error ?? "The donations were not saved. Try again." });
          return;
        }
        setMessage({ type: "success", text: `Saved ${result.saved} ${result.saved === 1 ? "venue" : "venues"}.` });
        router.refresh();
        setDrafts({});
      } catch {
        setMessage({ type: "error", text: "The donations were not saved. Check your connection and try again." });
      }
    });
  }

  if (venues.length === 0) {
    return <EmptyState title="No active venues" description="Add a facility first, then set its corporate donation here." />;
  }

  return (
    <form onSubmit={save} className="space-y-4" noValidate>
      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b bg-neutral-50">
              <tr>
                <th data-mobile="title" className={TH}>Venue</th>
                <th className={TH}>Donation for one time slot (GHS)</th>
                <th className={TH}>Offered to companies</th>
                <th className={TH}>Time slots</th>
              </tr>
            </thead>
            <tbody>
              {venues.map((venue) => {
                const draft = draftOf(venue);
                const problem = problemWith(draft);
                const priceId = `price-${venue.id}`;
                return (
                  <tr key={venue.id} className="border-t border-border/60">
                    <td className={cn(TD, "min-w-[13rem]")}>
                      <span className="block font-medium text-[var(--foreground)]">{venue.name}</span>
                      <span className="text-xs text-[var(--muted-foreground)]">
                        Up to {venue.capacity.toLocaleString()} people
                      </span>
                    </td>
                    <td className={TD}>
                      <Input
                        id={priceId}
                        aria-label={`Corporate donation for ${venue.name}`}
                        aria-invalid={problem ? true : undefined}
                        aria-describedby={problem ? `${priceId}-problem` : undefined}
                        inputMode="decimal"
                        autoComplete="off"
                        placeholder="Not set"
                        className="w-40 tabular-nums"
                        value={draft.price}
                        onChange={(event) => editPrice(venue, event.target.value)}
                      />
                      {problem && (
                        <span id={`${priceId}-problem`} className="mt-1 block text-xs text-red-700">
                          {problem}
                        </span>
                      )}
                    </td>
                    <td className={TD}>
                      <Switch
                        aria-label={`Offer ${venue.name} to companies`}
                        checked={draft.offered}
                        onCheckedChange={(offered) => edit(venue, { offered })}
                      />
                    </td>
                    <td className={TD}>
                      {venue.offered || venue.slotCount > 0 ? (
                        <Link
                          href={`/facilities/${venue.id}/slots`}
                          className="font-medium text-[var(--brand)] hover:underline"
                        >
                          {venue.slotCount > 0 ? `${venue.slotCount} a week` : "None yet: add some"}
                        </Link>
                      ) : (
                        <span className="text-[var(--muted-foreground)]">Set when offered</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <p className="text-sm text-[var(--muted-foreground)]">
        A venue without a donation shows “Donation on request” and cannot be booked online. The first time you offer a venue it
        copies its regular time slots; open its time slots to change the hours or give one slot its own donation.
      </p>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Button type="submit" disabled={isPending || hasProblem || changed.length === 0} className="gap-2">
          <Save size={15} aria-hidden /> {isPending ? "Saving…" : "Save donations"}
        </Button>
        {message && (
          <p
            role={message.type === "error" ? "alert" : "status"}
            className={cn("text-sm font-medium", message.type === "error" ? "text-red-700" : "text-emerald-700")}
          >
            {message.text}
          </p>
        )}
      </div>
    </form>
  );
}
