"use client";

import Link from "next/link";
import { format } from "date-fns";
import { ChevronRight } from "lucide-react";
import { cn, formatCurrency } from "@/lib/utils";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { AcPill, ContactButtons, DateChip, formatTimeRange } from "@/components/bookings/booking-list-parts";

export type BookingTableRow = {
  id: string;
  /** The booking's own page. Leave out when `onOpen` shows it in a sheet. */
  href?: string;
  title: string;
  /** Pills shown beside the title (type, AC, ceremony code…). */
  tags?: React.ReactNode;
  /** A quiet second line under the title. */
  subtitle?: React.ReactNode;
  facility: string;
  startTime: string;
  endTime: string;
  booker?: string;
  bookerNote?: string | null;
  phone?: string | null;
  amount: number;
  status: string;
  ac?: boolean;
};

const TH = "whitespace-nowrap px-5 py-3 text-left text-xs font-medium text-neutral-500";
const TD = "px-5 py-3 align-middle";

/**
 * Bookings as a table on desktop — when, what, where, who, how much, status —
 * and as compact cards on phones (see "Phone tables" in globals.css). A row
 * opens the booking: `onOpen` for a details sheet, or the row's `href` for a page.
 */
export default function BookingTable({
  rows,
  onOpen,
  showBooker = true,
  framed = true,
}: {
  rows: BookingTableRow[];
  onOpen?: (id: string) => void;
  showBooker?: boolean;
  /** Off inside a Panel, which already draws the frame. */
  framed?: boolean;
}) {
  return (
    <div className={cn(framed && "sm:overflow-hidden sm:rounded-xl sm:border sm:bg-white sm:shadow-sm")}>
      <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="bg-neutral-50">
          <tr>
            <th data-mobile="meta" className={cn(TH, "w-px")}>When</th>
            <th data-mobile="title" className={TH}>Booking</th>
            <th data-mobile="meta" className={TH}>Facility</th>
            {showBooker && <th data-mobile="meta" className={cn(TH, "sm:max-lg:hidden")}>Booker</th>}
            <th data-mobile="meta" className={cn(TH, "text-right")}>Donation</th>
            <th data-mobile="badge" className={TH}>Status</th>
            <th className={cn(TH, "w-px")}><span className="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((b) => {
            const start = new Date(b.startTime);
            const open = () => onOpen?.(b.id);
            const titleClass = "text-left font-medium text-[var(--foreground)] hover:underline focus-visible:underline focus-visible:outline-none";
            return (
              <tr
                key={b.id}
                onClick={(e) => {
                  // Links and buttons inside the row do their own thing.
                  if ((e.target as Element).closest("a, button")) return;
                  if (onOpen) open();
                }}
                className={cn("group border-t border-neutral-100 transition-colors hover:bg-neutral-50", onOpen && "cursor-pointer")}
              >
                <td className={cn(TD, "whitespace-nowrap")}>
                  <span className="hidden items-center gap-3 sm:flex">
                    <DateChip iso={b.startTime} />
                    <span className="leading-tight">
                      <span className="block text-sm text-[var(--foreground)]">{format(start, "EEE")}</span>
                      <span className="block text-xs text-[var(--muted-foreground)]">{formatTimeRange(b.startTime, b.endTime)}</span>
                    </span>
                  </span>
                  <span className="sm:hidden">{format(start, start.toDateString() === new Date(b.endTime).toDateString() ? "EEE d MMM, " : "EEE ")}{formatTimeRange(b.startTime, b.endTime)}</span>
                </td>
                <td className={cn(TD, "min-w-[14rem]")}>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    {b.href ? (
                      <Link href={b.href} className={titleClass}>{b.title}</Link>
                    ) : (
                      <button type="button" onClick={open} className={titleClass}>{b.title}</button>
                    )}
                    {b.ac && <AcPill />}
                    {b.tags}
                  </div>
                  {b.subtitle && <div className="mt-0.5 text-xs text-[var(--muted-foreground)]">{b.subtitle}</div>}
                </td>
                <td className={cn(TD, "text-[var(--slate)] sm:min-w-[8rem]")}>{b.facility}</td>
                {showBooker && (
                  <td className={cn(TD, "sm:max-lg:hidden lg:min-w-[9rem]")}>
                    <span className="block text-[var(--foreground)]">{b.booker || "—"}</span>
                    {b.bookerNote && <span className="block text-xs text-[var(--muted-foreground)]">{b.bookerNote}</span>}
                  </td>
                )}
                <td className={cn(TD, "whitespace-nowrap text-right font-medium tabular-nums text-[var(--foreground)]")}>
                  {formatCurrency(b.amount)}
                </td>
                <td className={TD}>
                  <StatusBadge status={b.status} size="xs" />
                </td>
                <td className={cn(TD, "whitespace-nowrap")}>
                  <div className="flex items-center justify-end gap-1.5">
                    {b.phone && <ContactButtons phone={b.phone} compact />}
                    {b.href ? (
                      <Link
                        href={b.href}
                        aria-label={`Open ${b.title}`}
                        className="flex size-8 items-center justify-center rounded-full text-[var(--muted-foreground)] hover:bg-muted hover:text-[var(--foreground)]"
                      >
                        <ChevronRight size={16} />
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={open}
                        aria-label={`Open ${b.title}`}
                        className="flex size-8 items-center justify-center rounded-full text-[var(--muted-foreground)] hover:bg-muted hover:text-[var(--foreground)]"
                      >
                        <ChevronRight size={16} />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      </div>
    </div>
  );
}
