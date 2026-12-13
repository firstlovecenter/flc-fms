import Link from "next/link";
import { Warehouse } from "lucide-react";
import type { ItemPickupStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { formatDateTime, cn } from "@/lib/utils";
import { BOOKING_ITEMS_INCLUDE, expectedItems, handoverWindow } from "@/lib/storeroom";
import { Card } from "@/components/ui/card";
import HandoverPhotos from "./HandoverPhotos";
import HandoverWindowForm from "./HandoverWindowForm";

const STATUS_LABEL: Record<ItemPickupStatus, { text: string; tone: string }> = {
  PICKED_UP: { text: "Items out", tone: "text-[var(--gold)]" },
  RETURN_SUBMITTED: { text: "Returned — awaiting staff check", tone: "text-[var(--gold)]" },
  RETURNED: { text: "Returned and checked", tone: "text-success" },
  RETURN_ISSUE: { text: "Returned with a problem", tone: "text-danger" },
};

const COND: Record<string, string> = { GOOD: "good", DAMAGED: "damaged", INCOMPLETE: "incomplete" };

/** Storeroom collection/return status for an item booking. Renders nothing for other bookings. */
export default async function BookingStoreroomCard({ bookingId, canManage }: { bookingId: string; canManage: boolean }) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      ...BOOKING_ITEMS_INCLUDE,
      handovers: {
        include: {
          verifiedBy: { select: { name: true } },
          resolvedBy: { select: { name: true } },
          lines: { include: { item: { select: { name: true } } } },
        },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  if (!booking) return null;

  const items = expectedItems(booking).filter((i) => i.storeroomId);
  if (items.length === 0) return null;

  const storeroomIds = [...new Set(items.map((i) => i.storeroomId!))];
  const storerooms = await prisma.storeroom.findMany({ where: { id: { in: storeroomIds } } });

  return (
    <Card className="gap-0 p-5 sm:p-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
          <Warehouse size={14} /> Storeroom collection
        </h2>
        <span className={cn("text-sm font-semibold", booking.itemStatus ? STATUS_LABEL[booking.itemStatus].tone : "text-[var(--muted)]")}>
          {booking.itemStatus ? STATUS_LABEL[booking.itemStatus].text : "Not collected yet"}
        </span>
      </div>

      <div className="space-y-4">
        {storerooms.map((room) => {
          const win = handoverWindow(booking, room);
          const roomItems = items.filter((i) => i.storeroomId === room.id);
          const pickup = booking.handovers.find((h) => h.type === "PICKUP" && h.storeroomId === room.id);
          const ret = booking.handovers.find((h) => h.type === "RETURN" && h.storeroomId === room.id);
          const overdue = pickup && !ret && win.returnDueAt < new Date();

          return (
            <div key={room.id} className="space-y-2 rounded-xl border border-[var(--border)] p-4 text-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-medium text-[var(--navy)]">{room.name}</p>
                <p className="text-xs text-[var(--muted)]">
                  Opens {formatDateTime(win.pickupOpensAt)} ·{" "}
                  <span className={cn(overdue && "font-semibold text-danger")}>{overdue ? "overdue since" : "due"} {formatDateTime(win.returnDueAt)}</span>
                </p>
              </div>
              <p className="text-xs text-[var(--slate)]">{roomItems.map((i) => `${i.quantity} × ${i.name}`).join(", ")}</p>

              {[pickup, ret].filter(Boolean).map((h) => h && (
                <div key={h.id} className="space-y-1.5 border-t border-[var(--border)] pt-2">
                  <p className="text-[var(--navy)]">
                    <strong className="font-medium">{h.type === "PICKUP" ? "Collected" : "Returned"}</strong> by {h.name}
                    <span className="text-[var(--muted)]"> · {formatDateTime(h.createdAt)}</span>
                  </p>
                  <ul className="text-xs text-[var(--slate)]">
                    {h.lines.map((l) => (
                      <li key={l.id}>
                        {l.item.name}: {l.quantity}/{l.expectedQuantity}, booker says {COND[l.condition]}
                        {l.staffCondition && <>, staff found <strong className={l.staffCondition === "GOOD" ? "" : "text-danger"}>{COND[l.staffCondition]}</strong></>}
                      </li>
                    ))}
                  </ul>
                  {h.remarks && <p className="text-xs text-[var(--slate)]">“{h.remarks}”</p>}
                  <HandoverPhotos photos={h.photos} />
                  {h.type === "RETURN" && (
                    h.verifiedAt ? (
                      <p className="text-xs text-[var(--muted)]">
                        Checked by {h.verifiedBy?.name ?? "staff"} · {formatDateTime(h.verifiedAt)}{h.verifiedNote ? ` — “${h.verifiedNote}”` : ""}
                        {h.resolvedAt && <> · resolved by {h.resolvedBy?.name ?? "staff"}: “{h.resolvedNote}”</>}
                      </p>
                    ) : (
                      <Link href="/storerooms" className="text-xs font-semibold text-[var(--gold)] hover:underline">Waiting for a staff check →</Link>
                    )
                  )}
                </div>
              ))}
            </div>
          );
        })}
      </div>

      {canManage && booking.status === "APPROVED" && booking.itemStatus !== "RETURNED" && (
        <HandoverWindowForm
          bookingId={booking.id}
          pickupOpensAt={booking.pickupOpensAt?.toISOString() ?? null}
          returnDueAt={booking.returnDueAt?.toISOString() ?? null}
        />
      )}
    </Card>
  );
}
