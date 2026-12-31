import Link from "next/link";
import {
  ArrowUpRight,
  Building2,
  CalendarCheck,
  CalendarDays,
  Landmark,
  PiggyBank,
  Plus,
  Receipt,
  TrendingDown,
  TrendingUp,
  Wallet,
  Wrench,
} from "lucide-react";
import { requireStaff } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import { getTotalIncomeIncludingBookingRevenue } from "@/lib/finance";
import type { Permission } from "@/lib/permissions";
import { getStaffAuthContext } from "@/lib/permissions/session";
import { formatCurrency } from "@/lib/utils";
import BookingTable from "@/components/bookings/BookingTable";
import PageHeader from "@/components/layout/PageHeader";
import Panel from "@/components/layout/Panel";
import { navSectionFor, staffNavSections } from "@/components/staff-shell/nav";
import { buttonVariants } from "@/components/ui/button-variants";
import StatCard from "@/components/ui/StatCard";

const RECENT_BOOKINGS = 6;

export default async function DashboardPage() {
  const session = await requireStaff();
  const isSuperAdmin = session.role === "SUPER_ADMIN";
  const ctx = isSuperAdmin ? null : await getStaffAuthContext(session.sub);
  const can = (permission: Permission) => isSuperAdmin || (ctx?.permissions[permission] ?? false);

  const [bookings, facilities, openMaintenance, finances] = await Promise.all([
    can("bookings:view") ? loadBookings() : null,
    can("facilities:view") ? prisma.facility.count({ where: { isActive: true } }) : null,
    can("maintenance:view")
      ? prisma.maintenanceRequest.count({ where: { status: { in: ["OPEN", "IN_PROGRESS"] } } })
      : null,
    can("finance:view") ? loadFinances() : null,
  ]);

  const focus = [
    bookings && bookings.pending > 0 && {
      text: `${count(bookings.pending, "booking")} waiting for approval`,
      action: "Review bookings",
      href: "/bookings?status=PENDING",
    },
    finances && finances.pendingExpenses > 0 && {
      text: `${count(finances.pendingExpenses, "expense")} waiting for review`,
      action: "Review expenses",
      href: "/transactions?tab=expenses&status=PENDING",
    },
  ].filter((item) => !!item);

  const workspaces = staffNavSections(session.role, ctx?.permissions)
    .flatMap((section) => section.items)
    .filter((item) => item.href !== "/dashboard");

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Campus overview"
        title={`Welcome, ${session.name.split(" ")[0]}`}
        description="What needs your attention across bookings, facilities and finances."
        actions={
          can("bookings:create") && (
            <Link href="/bookings/new" className={buttonVariants({ variant: "default" })}>
              <Plus aria-hidden /> New booking
            </Link>
          )
        }
      />

      <div className="grid gap-3 empty:hidden sm:grid-cols-2 xl:grid-cols-4">
        {bookings && (
          <>
            <StatCard
              label="Pending bookings"
              value={bookings.pending}
              icon={<CalendarDays />}
              href="/bookings?status=PENDING"
              attention={bookings.pending > 0}
            />
            <StatCard
              label="Approved bookings"
              value={bookings.approved}
              icon={<CalendarCheck />}
              href="/bookings?status=APPROVED"
            />
          </>
        )}
        {facilities !== null && (
          <StatCard label="Active facilities" value={facilities} icon={<Building2 />} href="/facilities" />
        )}
        {openMaintenance !== null && (
          <StatCard
            label="Open maintenance"
            value={openMaintenance}
            icon={<Wrench />}
            href="/maintenance"
            attention={openMaintenance > 0}
          />
        )}
      </div>

      {focus.length > 0 && (
        <aside
          aria-labelledby="campus-focus"
          className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-amber-200 bg-amber-50 px-5 py-4"
        >
          <div>
            <h2 id="campus-focus" className="font-semibold text-amber-950">
              Campus focus
            </h2>
            <p className="mt-1 text-sm text-amber-900">{focus.map((item) => item.text).join(" · ")}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {focus.map((item) => (
              <Link key={item.href} href={item.href} className={buttonVariants({ variant: "default" })}>
                {item.action} <ArrowUpRight aria-hidden />
              </Link>
            ))}
          </div>
        </aside>
      )}

      {finances && (
        <section aria-label="Finances" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Income"
            value={formatCurrency(finances.income)}
            icon={<TrendingUp />}
            href="/transactions?tab=income"
          />
          <StatCard
            label="Expenses"
            value={formatCurrency(finances.expenses)}
            icon={<TrendingDown />}
            href="/transactions?tab=expenses"
          />
          <StatCard
            label="Savings"
            value={formatCurrency(finances.savings)}
            icon={<PiggyBank />}
            href={can("finance:savings") ? "/transactions?tab=savings" : undefined}
          />
          <StatCard
            label="Available balance"
            value={formatCurrency(finances.available)}
            icon={<Wallet />}
            href="/transactions?tab=overview"
            attention={finances.available < 0}
          />
        </section>
      )}

      {(bookings || finances) && (
        <nav aria-label="Shortcuts" className="flex flex-wrap gap-2">
          {[
            { href: "/bookings", label: "All bookings", icon: CalendarDays, show: !!bookings },
            { href: "/transactions", label: "Transactions", icon: Receipt, show: !!finances },
            { href: "/reports", label: "Reports", icon: Landmark, show: can("reports:view") },
          ]
            .filter((link) => link.show)
            .map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                className="inline-flex min-h-10 items-center gap-2 rounded-lg border bg-white px-4 py-2 text-sm font-medium hover:bg-neutral-50"
              >
                <Icon aria-hidden className="size-4 text-neutral-500" /> {label}
              </Link>
            ))}
        </nav>
      )}

      {bookings ? (
        <Panel
          title="Recent bookings"
          actions={
            <Link href="/bookings" className="text-sm font-medium text-red-700 hover:underline">
              View all
            </Link>
          }
        >
          {bookings.recent.length === 0 ? (
            <p className="p-6 text-center text-sm text-neutral-500">No bookings yet.</p>
          ) : (
            <BookingTable
              framed={false}
              rows={bookings.recent.map((b) => ({
                id: b.id,
                href: bookingHref(b.id),
                title: b.title,
                facility: b.facility?.name ?? "Items only",
                startTime: b.startTime.toISOString(),
                endTime: b.endTime.toISOString(),
                booker: (b.patron ?? b.user)?.name,
                amount: Number(b.totalAmount),
                status: b.status,
              }))}
            />
          )}
        </Panel>
      ) : (
        <section aria-label="Your workspaces" className="grid gap-4 sm:grid-cols-2">
          {workspaces.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="flex items-start gap-3 rounded-xl border bg-white p-5 shadow-sm transition hover:border-red-200 hover:shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="rounded-lg bg-red-50 p-2 text-red-600">
                <Icon aria-hidden className="size-5" />
              </span>
              <span>
                <span className="block font-semibold text-neutral-900">{label}</span>
                <span className="mt-1 block text-sm text-neutral-500">{navSectionFor(href)}</span>
              </span>
            </Link>
          ))}
        </section>
      )}
    </div>
  );
}

const bookingHref = (id: string) => `/bookings/${id}`;

const count = (n: number, noun: string) => `${n.toLocaleString()} ${noun}${n === 1 ? "" : "s"}`;

async function loadBookings() {
  const [pending, approved, recent] = await Promise.all([
    prisma.booking.count({ where: { status: "PENDING", deletedAt: null } }),
    prisma.booking.count({ where: { status: "APPROVED", deletedAt: null } }),
    prisma.booking.findMany({
      where: { deletedAt: null },
      include: {
        facility: { select: { name: true } },
        patron: { select: { name: true } },
        user: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
      take: RECENT_BOOKINGS,
    }),
  ]);
  return { pending, approved, recent };
}

async function loadFinances() {
  const [pendingExpenses, incomeTotals, approved, savingsByType] = await Promise.all([
    prisma.expense.count({ where: { status: "PENDING", deletedAt: null } }),
    getTotalIncomeIncludingBookingRevenue(),
    prisma.expense.aggregate({ where: { status: "APPROVED", deletedAt: null }, _sum: { amount: true } }),
    prisma.savingsTransaction.groupBy({ by: ["type"], _sum: { amount: true } }),
  ]);
  const savingsOf = (type: string) =>
    Number(savingsByType.find((row) => row.type === type)?._sum.amount ?? 0);

  const income = incomeTotals.totalIncome;
  const expenses = Number(approved._sum.amount ?? 0);
  const savings = savingsOf("DEPOSIT") - savingsOf("WITHDRAWAL");
  return { pendingExpenses, income, expenses, savings, available: income - expenses - savings };
}
