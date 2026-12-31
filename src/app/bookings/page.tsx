import Link from "next/link";
import { Plus } from "lucide-react";
import { requirePerm } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import { buttonVariants } from "@/components/ui/button-variants";
import { cn } from "@/lib/utils";
import PageHeader from "@/components/layout/PageHeader";
import { FilterPills, ListPagination, SegmentLinks } from "@/components/layout/ListControls";
import BookingsListClient from "@/components/bookings/BookingsListClient";
import CeremonyBookingsTable, { type CeremonyBookingRow } from "@/components/bookings/CeremonyBookingsTable";
import type { Prisma } from "@prisma/client";
import { CORPORATE_CATEGORY, readCorporateDetails } from "@/lib/corporate";
import { CEREMONY_CATEGORIES, type CeremonyDetails } from "@/lib/ceremony-utils";

const STATUSES = ["ALL", "PENDING", "APPROVED", "REJECTED", "COMPLETED", "CANCELLED"] as const;
const STATUS_LABELS: Record<(typeof STATUSES)[number], string> = {
  ALL: "All",
  PENDING: "Pending",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

const TABS = {
  corporate: "Corporate",
  regular: "Regular",
  ceremony: "Ceremonies",
} as const;

type Tab = keyof typeof TABS;

const IS_CEREMONY: Prisma.BookingWhereInput = {
  OR: [{ ceremonyCode: { isNot: null } }, { category: { in: [...CEREMONY_CATEGORIES] } }],
};

/** Which bookings each tab lists. Every booking is in exactly one. */
const TAB_WHERE: Record<Tab, Prisma.BookingWhereInput> = {
  corporate: { deletedAt: null, category: CORPORATE_CATEGORY },
  ceremony: { deletedAt: null, ...IS_CEREMONY },
  regular: {
    deletedAt: null,
    ceremonyCode: null,
    category: { notIn: [...CEREMONY_CATEGORIES, CORPORATE_CATEGORY] },
  },
};

export default async function BookingsPage(
  props: {
    searchParams: Promise<{ status?: string; page?: string; tab?: string }>;
  }
) {
  const searchParams = await props.searchParams;
  const session = await requirePerm("bookings:view");

  const tab: Tab = searchParams.tab && searchParams.tab in TABS ? (searchParams.tab as Tab) : "regular";
  const tabWhere = TAB_WHERE[tab];
  const status = searchParams.status && searchParams.status !== "ALL"
    ? searchParams.status as any
    : undefined;
  const page = Number(searchParams.page ?? 1);
  const take = 20;

  const canManage = session.role === "SUPER_ADMIN" || (session.authContext?.permissions["bookings:approve"] ?? false);
  const isSuperAdmin = session.role === "SUPER_ADMIN";

  const pendingIn = (which: Tab) => prisma.booking.count({ where: { ...TAB_WHERE[which], status: "PENDING" } });
  const [corporate, regular, ceremony] = await Promise.all([
    pendingIn("corporate"),
    pendingIn("regular"),
    pendingIn("ceremony"),
  ]);
  const pending: Record<Tab, number> = { corporate, regular, ceremony };

  if (tab === "ceremony") {
    // ── Ceremony tab ──────────────────────────────────────────────────────────
    const where = { ...tabWhere, ...(status ? { status } : {}) };

    const [bookings, total, statusCounts] = await prisma.$transaction([
      prisma.booking.findMany({
        where,
        include: {
          facility:     { select: { id: true, name: true } },
          patron:       { select: { name: true, phone: true, email: true } },
          user:         { select: { name: true, phone: true, email: true } },
          ceremonyCode: { select: { code: true, ceremonyType: true } },
        },
        orderBy: [{ status: "asc" }, { startTime: "asc" }],
        skip: (page - 1) * take,
        take,
      }),
      prisma.booking.count({ where }),
      prisma.booking.groupBy({ by: ["status"], where: tabWhere, orderBy: { status: "asc" }, _count: { _all: true } }),
    ]);

    const ceremonyRows: CeremonyBookingRow[] = bookings.map((b) => {
      const booker = b.patron ?? b.user;
      const cd     = b.ceremonyDetails as CeremonyDetails | null;
      const ctype  = (cd?.type
        ?? b.ceremonyCode?.ceremonyType?.toLowerCase()
        ?? (b.category?.toUpperCase() === "WEDDING" ? "wedding" : b.category?.toUpperCase() === "NAMING" ? "naming" : null)) as "wedding" | "naming" | null;
      return {
        id:                b.id,
        title:             b.title,
        facilityName:      b.facility?.name ?? "N/A",
        status:            b.status,
        totalAmount:       Number(b.totalAmount),
        acRequested:       b.acRequested,
        startTime:         b.startTime.toISOString(),
        endTime:           b.endTime.toISOString(),
        bookerName:        booker?.name ?? "—",
        bookerPhone:       booker?.phone ?? null,
        bookerEmail:       booker?.email ?? null,
        createdByStaffName: b.user?.name ?? null,
        rejectionReason:   b.rejectionReason,
        notes:             b.notes,
        ceremonyType:      ctype,
        ceremonyCodeValue: b.ceremonyCode?.code ?? null,
        // Wedding fields
        brideName:         cd && cd.type === "wedding" ? cd.brideName    : null,
        groomName:         cd && cd.type === "wedding" ? cd.groomName    : null,
        contactWhatsApp:   cd && cd.type === "wedding" ? cd.contactWhatsApp : null,
        // Naming fields
        fatherName:        cd && cd.type === "naming"  ? cd.fatherName   : null,
        motherName:        cd && cd.type === "naming"  ? cd.motherName   : null,
        childrenNames:     cd && cd.type === "naming"  ? cd.childrenNames : null,
        childBirthday:     cd && cd.type === "naming"  ? cd.childBirthday : null,
        pastorName:        cd && cd.type === "naming"  ? cd.pastorName   : null,
      };
    });

    return (
      <div className="space-y-5">
        <BookingsHeader canManage={canManage} />
        <ListControls tab={tab} status={searchParams.status} counts={statusCounts} pending={pending} />

        <CeremonyBookingsTable
          bookings={ceremonyRows}
          canManage={canManage}
          isSuperAdmin={isSuperAdmin}
        />

        <ListPagination
          page={page}
          pageSize={take}
          total={total}
          hrefFor={(p) => `/bookings?tab=ceremony&status=${searchParams.status ?? "ALL"}&page=${p}`}
        />
      </div>
    );
  }

  // ── Corporate and regular tabs ─────────────────────────────────────────────────────────────
  const where = { ...tabWhere, ...(status ? { status } : {}) };

  const [bookings, total, facilities, categories, statusCounts] = await prisma.$transaction([
    prisma.booking.findMany({
      where,
      include: {
        facility: { select: { id: true, name: true } },
        patron:   { select: { name: true, phone: true, email: true } },
        user:     { select: { name: true, phone: true, email: true } },
        lineItems: {
          include: {
            item:   { select: { name: true, unit: true } },
            bundle: { select: { name: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * take,
      take,
    }),
    prisma.booking.count({ where }),
    prisma.facility.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        pricing: {
          where: { isActive: true },
          select: { category: true },
        },
      },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    prisma.bookingCategory.findMany({
      where: { isActive: true },
      select: { slug: true, name: true },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.booking.groupBy({ by: ["status"], where: tabWhere, orderBy: { status: "asc" }, _count: { _all: true } }),
  ]);

  const STATUS_PRIORITY: Record<string, number> = { PENDING: 0, APPROVED: 1, COMPLETED: 2, REJECTED: 3, CANCELLED: 4 };
  const sorted = [...bookings].sort((a, b) => {
    const pa = STATUS_PRIORITY[a.status] ?? 5;
    const pb = STATUS_PRIORITY[b.status] ?? 5;
    if (pa !== pb) return pa - pb;
    return b.createdAt.getTime() - a.createdAt.getTime();
  });

  const bookingRows = sorted.map((b) => {
    const booker = b.patron ?? b.user;
    return {
      id:              b.id,
      title:           b.title,
      description:     b.description,
      facilityId:      b.facilityId,
      facilityName:    b.facility?.name ?? "N/A",
      category:        b.category,
      status:          b.status,
      totalAmount:     Number(b.totalAmount),
      resolvedUnitPrice: Number(b.resolvedUnitPrice),
      resolvedPricingSource: b.resolvedPricingSource,
      acRequested:     b.acRequested,
      startTime:       b.startTime.toISOString(),
      endTime:         b.endTime.toISOString(),
      notes:           b.notes,
      rejectionReason: b.rejectionReason,
      bookerName:      booker?.name ?? "-",
      corporate:       readCorporateDetails(b.corporateDetails),
      bookerPhone:     booker?.phone ?? null,
      bookerEmail:     booker?.email ?? null,
      createdByStaffName: b.user?.name ?? null,
      lineItems:       b.lineItems.map((li) => ({
        label:     li.item?.name ?? li.bundle?.name ?? "Item",
        unit:      li.item?.unit ?? null,
        quantity:  li.quantity,
        unitPrice: Number(li.unitPrice),
        subtotal:  Number(li.subtotal),
      })),
    };
  });

  const facilityOptions = facilities.map((f) => ({
    id: f.id,
    name: f.name,
    categories: f.pricing.map((p) => p.category),
  }));

  return (
    <div className="space-y-5">
      <BookingsHeader canManage={canManage} />
      <ListControls tab={tab} status={searchParams.status} counts={statusCounts} pending={pending} />

      <BookingsListClient
        initialBookings={bookingRows}
        canManage={canManage}
        isSuperAdmin={isSuperAdmin}
        facilities={facilityOptions}
        categories={categories}
      />

      <ListPagination
        page={page}
        pageSize={take}
        total={total}
        hrefFor={(p) => `/bookings?tab=${tab}&status=${searchParams.status ?? "ALL"}&page=${p}`}
      />
    </div>
  );
}

// ── Page pieces ───────────────────────────────────────────────────────────────

function BookingsHeader({ canManage }: { canManage: boolean }) {
  return (
    <PageHeader
      title="Bookings"
      description="Review requests, keep track of upcoming use, and reach bookers. Pending requests are listed first, and the number on each tab is how many are waiting."
      actions={canManage ? (
        <>
          <Link href="/bookings/new?type=corporate" className={cn(buttonVariants({ variant: "outline" }), "gap-2")}>
            <Plus size={15} /> Corporate
          </Link>
          <Link href="/bookings/new?type=wedding" className={cn(buttonVariants({ variant: "outline" }), "gap-2")}>
            <Plus size={15} /> Wedding
          </Link>
          <Link href="/bookings/new?type=naming" className={cn(buttonVariants({ variant: "outline" }), "gap-2")}>
            <Plus size={15} /> Baby Naming Ceremony
          </Link>
          <Link href="/bookings/new-items" className={cn(buttonVariants({ variant: "outline" }), "gap-2")}>
            <Plus size={15} /> Items
          </Link>
          <Link href="/bookings/new" className={cn(buttonVariants({ variant: "default" }), "gap-2")}>
            <Plus size={15} /> New booking
          </Link>
        </>
      ) : undefined}
    />
  );
}

/** The booking type tabs, then the status pills with a count for each. */
function ListControls({
  tab,
  status,
  counts,
  pending,
}: {
  tab: Tab;
  status?: string;
  counts: { status: string; _count: { _all: number } }[];
  /** Requests waiting in each tab, so none is missed behind another. */
  pending: Record<Tab, number>;
}) {
  const statusParam = status && status !== "ALL" ? `&status=${status}` : "";
  const countFor = (s: string) =>
    s === "ALL"
      ? counts.reduce((n, c) => n + c._count._all, 0)
      : counts.find((c) => c.status === s)?._count._all ?? 0;
  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <SegmentLinks
        label="Booking type"
        value={tab}
        tabs={(Object.keys(TABS) as Tab[]).map((value) => ({
          value,
          label: TABS[value],
          href: `/bookings?tab=${value}${statusParam}`,
          count: pending[value] || undefined,
        }))}
      />
      <FilterPills
        label="Status"
        value={status ?? "ALL"}
        options={STATUSES.map((s) => ({
          value: s,
          label: STATUS_LABELS[s],
          count: countFor(s),
          href: `/bookings?tab=${tab}&status=${s}`,
        }))}
      />
    </div>
  );
}
