import Link from "next/link";
import { AlertTriangle, ClipboardCheck, Clock, PackageOpen, Plus, Warehouse } from "lucide-react";
import { requirePerm } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import { cn, formatDateTime } from "@/lib/utils";
import { expectedItemsAt, handoverWindow, BOOKING_ITEMS_INCLUDE } from "@/lib/storeroom";
import PageHeader from "@/components/layout/PageHeader";
import StatCard from "@/components/ui/StatCard";
import { Card } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button-variants";
import VerifyReturnCard from "@/components/storerooms/VerifyReturnCard";
import ResolveIssueForm from "@/components/storerooms/ResolveIssueForm";
import HandoverPhotos from "@/components/storerooms/HandoverPhotos";

export const dynamic = "force-dynamic";

const HANDOVER_DETAIL = {
  booking: { select: { id: true, title: true } },
  storeroom: { select: { name: true } },
  verifiedBy: { select: { name: true } },
  lines: { include: { item: { select: { name: true } } } },
} as const;

export default async function StoreroomsPage() {
  const session = await requirePerm(["storerooms:manage", "checkin:perform"]);
  const perms = session.authContext?.permissions;
  const isSA = session.role === "SUPER_ADMIN";
  const canManage = isSA || (perms?.["storerooms:manage"] ?? false);
  const canVerify = isSA || (perms?.["checkin:perform"] ?? false);
  const canResolve = canManage || isSA || (perms?.["bookings:approve"] ?? false);

  const [storerooms, toCheck, issues, outBookings, recent] = await Promise.all([
    prisma.storeroom.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { items: true } } } }),
    prisma.itemHandover.findMany({
      where: { type: "RETURN", verifiedAt: null },
      include: HANDOVER_DETAIL,
      orderBy: { createdAt: "asc" },
    }),
    prisma.itemHandover.findMany({
      where: { type: "RETURN", staffIssue: true, resolvedAt: null },
      include: HANDOVER_DETAIL,
      orderBy: { verifiedAt: "asc" },
    }),
    prisma.booking.findMany({
      where: { itemStatus: "PICKED_UP", deletedAt: null },
      include: {
        ...BOOKING_ITEMS_INCLUDE,
        patron: { select: { name: true, phone: true } },
        user: { select: { name: true, phone: true } },
        handovers: { include: { storeroom: true } },
      },
      orderBy: { endTime: "asc" },
    }),
    prisma.itemHandover.findMany({
      include: HANDOVER_DETAIL,
      orderBy: { createdAt: "desc" },
      take: 25,
    }),
  ]);

  const now = new Date();
  // One row per storeroom a booking still has items out from.
  const itemsOut = outBookings.flatMap((b) =>
    b.handovers
      .filter((h) => h.type === "PICKUP" && !b.handovers.some((r) => r.type === "RETURN" && r.storeroomId === h.storeroomId))
      .map((h) => ({
        key: `${b.id}-${h.storeroomId}`,
        bookingId: b.id,
        title: b.title,
        contactPhone: b.contactPhone ?? (b.patron ?? b.user)?.phone ?? null,
        storeroomName: h.storeroom.name,
        collectedBy: h.name,
        items: expectedItemsAt(b, h.storeroomId),
        dueAt: handoverWindow(b, h.storeroom).returnDueAt,
      })),
  ).sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime());
  const overdue = itemsOut.filter((o) => o.dueAt < now).length;

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Storerooms"
        description="Self-service collection and return of booked items. Bookers scan the QR code on the door; staff check every return."
        actions={canManage ? (
          <Link href="/storerooms/new" className={cn(buttonVariants({ variant: "default" }), "gap-2")}>
            <Plus size={15} /> New storeroom
          </Link>
        ) : undefined}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Returns to check" value={toCheck.length} color="brand" icon={<ClipboardCheck size={16} />} sub="Awaiting staff" />
        <StatCard label="Open problems" value={issues.length} color="danger" icon={<AlertTriangle size={16} />} sub="Damaged or incomplete" />
        <StatCard label="Items out" value={itemsOut.length} color="inventory" icon={<PackageOpen size={16} />} sub="Collected, not returned" />
        <StatCard label="Overdue" value={overdue} color={overdue ? "danger" : "neutral"} icon={<Clock size={16} />} sub="Past return time" />
      </div>

      {/* Returns awaiting staff check */}
      <Section title="Returns to check" icon={<ClipboardCheck size={16} />} empty={toCheck.length === 0 ? "No returns waiting. 🎉" : undefined}>
        <div className="grid gap-4 lg:grid-cols-2">
          {toCheck.map((h) => (
            <VerifyReturnCard
              key={h.id}
              canVerify={canVerify}
              handover={{
                id: h.id,
                bookingId: h.booking.id,
                bookingTitle: h.booking.title,
                storeroomName: h.storeroom.name,
                name: h.name,
                createdAt: h.createdAt.toISOString(),
                remarks: h.remarks,
                photos: h.photos,
                reportedIssue: h.reportedIssue,
                lines: h.lines.map((l) => ({
                  id: l.id, name: l.item.name, expectedQuantity: l.expectedQuantity, quantity: l.quantity, condition: l.condition,
                })),
              }}
            />
          ))}
        </div>
      </Section>

      {/* Open problems */}
      {issues.length > 0 && (
        <Section title="Open problems" icon={<AlertTriangle size={16} />}>
          <div className="divide-y divide-[var(--border)]">
            {issues.map((h) => (
              <div key={h.id} className="space-y-2 px-5 py-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <Link href={`/bookings/${h.booking.id}`} className="font-semibold text-[var(--foreground)] hover:underline">{h.booking.title}</Link>
                  <span className="text-xs text-[var(--muted-foreground)]">{h.storeroom.name} · checked by {h.verifiedBy?.name ?? "—"}</span>
                </div>
                <ul className="text-sm text-[var(--slate)]">
                  {h.lines.filter((l) => l.staffCondition && l.staffCondition !== "GOOD").map((l) => (
                    <li key={l.id}>{l.item.name}: <strong className="text-red-700">{l.staffCondition?.toLowerCase()}</strong> ({l.quantity}/{l.expectedQuantity} returned)</li>
                  ))}
                </ul>
                {h.verifiedNote && <p className="text-sm text-[var(--slate)]">“{h.verifiedNote}”</p>}
                <HandoverPhotos photos={h.photos} />
                {canResolve && <ResolveIssueForm handoverId={h.id} />}
              </div>
            ))}
          </div>
        </Section>
      )}

      {/* Items currently out */}
      <Section title="Items out" icon={<PackageOpen size={16} />} empty={itemsOut.length === 0 ? "Nothing is out right now." : undefined}>
        <div className="divide-y divide-[var(--border)]">
          {itemsOut.map((o) => (
            <div key={o.key} className="flex flex-wrap items-start justify-between gap-3 px-5 py-3">
              <div className="min-w-0">
                <Link href={`/bookings/${o.bookingId}`} className="font-medium text-[var(--foreground)] hover:underline">{o.title}</Link>
                <p className="text-xs text-[var(--muted-foreground)]">
                  {o.storeroomName} · collected by {o.collectedBy}{o.contactPhone ? ` · ${o.contactPhone}` : ""}
                </p>
                <p className="text-xs text-[var(--slate)]">{o.items.map((i) => `${i.quantity} × ${i.name}`).join(", ")}</p>
              </div>
              <span className={cn("text-xs font-semibold", o.dueAt < now ? "text-red-700" : "text-[var(--muted-foreground)]")}>
                {o.dueAt < now ? "Overdue · " : "Due "}{formatDateTime(o.dueAt)}
              </span>
            </div>
          ))}
        </div>
      </Section>

      {/* Recent activity */}
      <Section title="Recent activity" icon={<Clock size={16} />} empty={recent.length === 0 ? "No collections or returns yet." : undefined}>
        <div className="divide-y divide-[var(--border)]">
          {recent.map((h) => (
            <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5 text-sm">
              <span className="min-w-0">
                <strong className="font-medium text-[var(--foreground)]">{h.type === "PICKUP" ? "Collected" : "Returned"}</strong>{" "}
                <Link href={`/bookings/${h.booking.id}`} className="hover:underline">{h.booking.title}</Link>
                <span className="text-[var(--muted-foreground)]"> · {h.name} · {h.storeroom.name}</span>
                {(h.reportedIssue || h.staffIssue) && <span className="ml-1.5 text-xs font-semibold text-red-700">problem</span>}
              </span>
              <span className="text-xs text-[var(--muted-foreground)]">{formatDateTime(h.createdAt)}</span>
            </div>
          ))}
        </div>
      </Section>

      {/* Storerooms */}
      {canManage && (
        <Section title="Storerooms" icon={<Warehouse size={16} />} empty={storerooms.length === 0 ? "No storerooms yet. Create one, then assign items to it from Items & Packages." : undefined}>
          <div className="divide-y divide-[var(--border)]">
            {storerooms.map((s) => (
              <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                <div>
                  <p className="font-medium text-[var(--foreground)]">
                    {s.name}
                    {!s.isActive && <span className="ml-2 text-xs font-normal text-[var(--muted-foreground)]">(inactive)</span>}
                  </p>
                  <p className="text-xs text-[var(--muted-foreground)]">
                    {s._count.items} item{s._count.items === 1 ? "" : "s"} · pickup opens {s.pickupLeadMinutes} min before · due {s.returnGraceMinutes} min after
                    {!s.accessCode && <span className="font-semibold text-red-700"> · no door code set</span>}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Link href={`/storerooms/${s.id}/poster`} className={buttonVariants({ variant: "outline", size: "sm" })}>QR poster</Link>
                  <Link href={`/storerooms/${s.id}`} className={buttonVariants({ variant: "outline", size: "sm" })}>Edit</Link>
                </div>
              </div>
            ))}
          </div>
        </Section>
      )}
    </div>
  );
}

function Section({ title, icon, empty, children }: { title: string; icon: React.ReactNode; empty?: string; children: React.ReactNode }) {
  return (
    <Card className="gap-0 overflow-hidden p-0">
      <div className="border-b border-[var(--border)] px-5 py-3.5">
        <h2 className="flex items-center gap-2 font-semibold text-[var(--foreground)]">{icon} {title}</h2>
      </div>
      {empty ? <p className="px-5 py-8 text-center text-sm text-[var(--muted-foreground)]">{empty}</p> : <div className={title === "Returns to check" ? "p-4" : ""}>{children}</div>}
    </Card>
  );
}
