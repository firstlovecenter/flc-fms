import Link from "next/link";
import { Package, Tag, ArrowRightLeft, Wrench, AlertTriangle, CheckCircle, Clock, Plus } from "lucide-react";
import { requirePerm } from "@/lib/auth/guards";
import { getInventorySummary, getInventoryItems, getActiveCheckouts, getInventoryMaintenanceLogs } from "@/actions/inventory.actions";
import { cn } from "@/lib/utils";
import type { InventoryStatus } from "@prisma/client";
import Panel from "@/components/layout/Panel";
import PageHeader from "@/components/layout/PageHeader";
import StatCard from "@/components/ui/StatCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { buttonVariants } from "@/components/ui/button-variants";


function formatCurrency(n: number) {
  return new Intl.NumberFormat("en-GH", { style: "currency", currency: "GHS", maximumFractionDigits: 0 }).format(n);
}

export default async function InventoryPage() {
  const session = await requirePerm("inventory:view");
  const canManage = session.role === "SUPER_ADMIN" || (session.authContext?.permissions["inventory:manage"] ?? false);

  // The item list is for people who manage inventory.
  const itemsHref = (status?: InventoryStatus) =>
    canManage ? `/inventory/items${status ? `?status=${status}` : ""}` : undefined;

  const [summary, { items }, { checkouts }, { logs }] = await Promise.all([
    getInventorySummary(),
    getInventoryItems({ page: 1 }),
    getActiveCheckouts({ page: 1 }),
    getInventoryMaintenanceLogs({ page: 1 }),
  ]);

  const viewAll = (status?: InventoryStatus) =>
    canManage && (
      <Link href={itemsHref(status)!} className="text-sm font-medium text-red-700 hover:underline">
        View all
      </Link>
    );

  return (
    <div className="space-y-5">

      {/* Header */}
      <PageHeader
        title="Inventory"
        description="Equipment and supplies on campus: where they are, who has them, and what needs repair."
        meta={<>{summary.totalItems} item{summary.totalItems !== 1 ? "s" : ""} tracked · est. value {formatCurrency(summary.totalEstimatedValue)}</>}
       
        actions={
          canManage ? (
            <>
              <Link href="/inventory/categories" className={cn(buttonVariants({ variant: "outline" }), "gap-2")}><Tag size={15} /> Categories</Link>
              <Link href="/inventory/items/new" className={cn(buttonVariants({ variant: "default" }), "gap-2")}><Plus size={15} /> Add item</Link>
            </>
          ) : undefined
        }
      />

      {/* Summary tiles */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard label="Items" value={summary.totalItems} icon={<Package size={16} />} href={itemsHref()} sub="Tracked on campus" />
        <StatCard label="Available" value={summary.availableItems} icon={<CheckCircle size={16} />} href={itemsHref("AVAILABLE")} sub="Ready to check out" />
        <StatCard label="Checked out" value={summary.checkedOutItems} icon={<ArrowRightLeft size={16} />} href={itemsHref("CHECKED_OUT")} sub="With staff now" />
        <StatCard label="Overdue returns" value={summary.overdueCheckouts} icon={<AlertTriangle size={16} />} href={itemsHref("CHECKED_OUT")} sub="Past their due date" attention={summary.overdueCheckouts > 0} />
        <StatCard label="In maintenance" value={summary.underMaintenanceItems} icon={<Wrench size={16} />} href={itemsHref("UNDER_MAINTENANCE")} sub="Out of service" />
        <StatCard label="Open repairs" value={summary.openMaintenanceLogs} icon={<Clock size={16} />} href={itemsHref("UNDER_MAINTENANCE")} sub="Logs not closed" />
      </div>

        {/* Active checkouts */}
        <Panel title="Active checkouts" actions={viewAll("CHECKED_OUT")}>
          {checkouts.length === 0 ? (
            <p className="p-5 px-5 text-[var(--muted-foreground)] text-sm">No active checkouts.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b bg-neutral-50">
                  <tr>
                    {["Item", "Checked out by", "Due back"].map((h) => (
                      <th key={h} className="whitespace-nowrap px-5 py-3 text-left text-xs font-medium text-neutral-500">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {checkouts.slice(0, 5).map((co) => {
                    const isOverdue = co.dueBack && new Date(co.dueBack) < new Date();
                    return (
                      <tr key={co.id} className="border-t border-neutral-100 transition-colors hover:bg-neutral-50">
                        <td className="py-3 px-5">
                          <p className="font-semibold text-[var(--foreground)] text-[0.85rem]">{co.item.name}</p>
                          {co.item.assetTag && <p className="text-[0.72rem] text-[var(--muted-foreground)]">#{co.item.assetTag}</p>}
                        </td>
                        <td className="py-3 px-5 text-[var(--slate)] whitespace-nowrap">{co.checkedOutBy.name}</td>
                        <td className="py-3 px-5 whitespace-nowrap">
                          {co.dueBack ? (
                            <span className={`text-[0.8rem] font-semibold ${isOverdue ? "text-red-700" : "text-[var(--slate)]"}`}>
                              {isOverdue ? "Overdue, " : ""}{new Date(co.dueBack).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                            </span>
                          ) : (
                            <span className="text-[var(--muted-foreground)] text-[0.8rem]">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Panel>

      {/* Recent items */}
      <Panel title="Recent items" actions={viewAll()}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b bg-neutral-50">
              <tr>
                {["Item", "Category", "Location", "Qty", "Condition", "Status"].map((h) => (
                  <th key={h} className="whitespace-nowrap px-5 py-3 text-left text-xs font-medium text-neutral-500">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {items.slice(0, 8).map((item) => (
                <tr key={item.id} className="border-t border-neutral-100 transition-colors hover:bg-neutral-50">
                  <td className="py-3 px-5">
                    <Link href={`/inventory/items/${item.id}`} className="no-underline">
                      <p className="font-semibold text-[var(--foreground)] text-[0.875rem]">{item.name}</p>
                      {item.assetTag && <p className="text-[0.72rem] text-[var(--muted-foreground)]">#{item.assetTag}</p>}
                    </Link>
                  </td>
                  <td className="py-3 px-5 text-[var(--slate)] text-[0.85rem]">{item.category?.name ?? "—"}</td>
                  <td className="py-3 px-5 text-[var(--slate)] text-[0.85rem]">{item.location ?? "—"}</td>
                  <td className="py-3 px-5 text-[var(--slate)] text-[0.85rem] text-center">{item.quantity}</td>
                  <td className="py-3 px-5">
                    <ConditionBadge condition={item.condition} />
                  </td>
                  <td className="py-3 px-5">
                    <ItemStatusBadge status={item.status} />
                  </td>
                </tr>
              ))}
              {items.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 px-5 text-center text-[var(--muted-foreground)]">
                    No inventory items yet. <Link href="/inventory/items/new" className="text-[var(--brand)] font-semibold">Add the first item →</Link>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}

function ConditionBadge({ condition }: { condition: string }) {
  const map: Record<string, { label: string; classes: string }> = {
    EXCELLENT:  { label: "Excellent",  classes: "bg-emerald-50 text-emerald-700 border border-emerald-200" },
    GOOD:       { label: "Good",       classes: "bg-blue-50 text-blue-700 border border-blue-200" },
    FAIR:       { label: "Fair",       classes: "bg-amber-50 text-amber-700 border border-amber-200" },
    POOR:       { label: "Poor",       classes: "bg-red-50 text-red-700 border border-red-200" },
    DAMAGED:    { label: "Damaged",    classes: "bg-red-50 text-red-700 border border-red-200" },
    DISPOSED:   { label: "Disposed",   classes: "bg-foreground/5 text-muted-foreground border border-foreground/10" },
  };
  const s = map[condition] ?? { label: condition, classes: "bg-foreground/5 text-muted-foreground border border-foreground/10" };
  return <span className={`text-[0.72rem] font-bold px-2 py-0.5 rounded-full ${s.classes}`}>{s.label}</span>;
}

function ItemStatusBadge({ status }: { status: string }) {
  if (status === "IN_USE") return <StatusBadge status="CHECKED_OUT" label="In Use" />;
  if (status === "LOST")   return <StatusBadge status="FAILED" label="Lost" />;
  return <StatusBadge status={status} />;
}
