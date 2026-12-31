import PageHeader from "@/components/layout/PageHeader";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requirePerm } from "@/lib/auth/guards";
import { getInventoryItem } from "@/actions/inventory.actions";
import { formatCurrency } from "@/lib/utils";
import { ConditionBadge, ItemStatusBadge } from "@/components/inventory/ItemBadges";
import DeactivateItemButton from "@/components/inventory/DeactivateItemButton";
import { Card } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button-variants";
import { cn } from "@/lib/utils";

function fmt(d: Date | string) {
  return new Date(d).toLocaleDateString("en-GH", { day: "numeric", month: "short", year: "numeric" });
}

export default async function InventoryItemDetailPage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await requirePerm("inventory:view");
  const canManage = session.role === "SUPER_ADMIN" || (session.authContext?.permissions["inventory:manage"] ?? false);

  const item = await getInventoryItem(params.id);
  if (!item) notFound();

  return (
    <div className="page-narrow-lg space-y-5">
      <PageHeader
        back={{ href: "/inventory/items", label: "Inventory items" }}
        title={item.name}
        description={item.category?.name ?? "Uncategorized"}
        actions={
          canManage && (
            <>
              <Link href={`/inventory/items/${item.id}/edit`} className={cn(buttonVariants({ variant: "outline" }))}>
                Edit
              </Link>
              <DeactivateItemButton id={item.id} name={item.name} redirectTo="/inventory/items" />
            </>
          )
        }
      />
      <Card className="p-5 gap-4">
        <div className="flex flex-wrap gap-2">
          <ItemStatusBadge status={item.status} />
          <ConditionBadge condition={item.condition} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3 text-sm">
          <div>
            <span className="text-[var(--muted-foreground)] font-medium uppercase tracking-wide text-xs">Quantity</span>
            <p className="mt-0.5 text-[var(--foreground)]">{item.quantity}</p>
          </div>
          <div>
            <span className="text-[var(--muted-foreground)] font-medium uppercase tracking-wide text-xs">Location</span>
            <p className="mt-0.5 text-[var(--foreground)]">{item.location ?? "—"}</p>
          </div>
          <div>
            <span className="text-[var(--muted-foreground)] font-medium uppercase tracking-wide text-xs">Serial Number</span>
            <p className="mt-0.5 text-[var(--foreground)] font-mono">{item.serialNumber ?? "—"}</p>
          </div>
          <div>
            <span className="text-[var(--muted-foreground)] font-medium uppercase tracking-wide text-xs">Asset Tag</span>
            <p className="mt-0.5 text-[var(--foreground)] font-mono">{item.assetTag ?? "—"}</p>
          </div>
          <div>
            <span className="text-[var(--muted-foreground)] font-medium uppercase tracking-wide text-xs">Unit Cost</span>
            <p className="mt-0.5 text-[var(--foreground)]">{item.unitCost != null ? formatCurrency(Number(item.unitCost)) : "—"}</p>
          </div>
          <div>
            <span className="text-[var(--muted-foreground)] font-medium uppercase tracking-wide text-xs">Supplier</span>
            <p className="mt-0.5 text-[var(--foreground)]">{item.supplier ?? "—"}</p>
          </div>
          <div>
            <span className="text-[var(--muted-foreground)] font-medium uppercase tracking-wide text-xs">Purchase Date</span>
            <p className="mt-0.5 text-[var(--foreground)]">{item.purchaseDate ? fmt(item.purchaseDate) : "—"}</p>
          </div>
          <div>
            <span className="text-[var(--muted-foreground)] font-medium uppercase tracking-wide text-xs">Warranty Expiry</span>
            <p className="mt-0.5 text-[var(--foreground)]">{item.warrantyExp ? fmt(item.warrantyExp) : "—"}</p>
          </div>
        </div>

        {item.description && (
          <div>
            <span className="text-[var(--muted-foreground)] font-medium uppercase tracking-wide text-xs">Description</span>
            <p className="mt-0.5 text-sm text-[var(--slate)] whitespace-pre-wrap">{item.description}</p>
          </div>
        )}

        {item.notes && (
          <div>
            <span className="text-[var(--muted-foreground)] font-medium uppercase tracking-wide text-xs">Notes</span>
            <p className="mt-0.5 text-sm text-[var(--slate)] whitespace-pre-wrap">{item.notes}</p>
          </div>
        )}

        {item.images.length > 0 && (
          <div className="flex gap-2 flex-wrap pt-1">
            {item.images.map((src) => (
              // eslint-disable-next-line @next/next/no-img-element
              (<img key={src} src={src} alt={item.name} className="w-24 h-24 object-cover rounded-2xl border border-border" />)
            ))}
          </div>
        )}
      </Card>
      <Card className="overflow-hidden p-0 gap-0">
        <div className="px-5 py-4 border-b border-[var(--border)]">
          <h3 className="font-semibold text-[var(--foreground)] text-sm">Recent Checkouts</h3>
        </div>
        {item.checkouts.length === 0 ? (
          <div className="px-5 py-6 text-center text-sm text-[var(--muted-foreground)]">No checkout history.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-neutral-50">
                <tr>
                  <th className="whitespace-nowrap px-5 py-3 text-left text-xs font-medium text-neutral-500">Checked Out</th>
                  <th className="whitespace-nowrap px-5 py-3 text-left text-xs font-medium text-neutral-500">By</th>
                  <th className="whitespace-nowrap px-5 py-3 text-left text-xs font-medium text-neutral-500">Purpose</th>
                  <th className="whitespace-nowrap px-5 py-3 text-left text-xs font-medium text-neutral-500">Returned</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {item.checkouts.map((c) => (
                  <tr key={c.id}>
                    <td className="px-5 py-3 text-xs text-[var(--muted-foreground)]">{fmt(c.checkedOutAt)}</td>
                    <td className="px-5 py-3 text-xs">{c.checkedOutBy.name}</td>
                    <td className="px-5 py-3 text-xs">{c.purpose}</td>
                    <td className="px-5 py-3 text-xs text-[var(--muted-foreground)]">{c.returnedAt ? fmt(c.returnedAt) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <Card className="overflow-hidden p-0 gap-0">
        <div className="px-5 py-4 border-b border-[var(--border)]">
          <h3 className="font-semibold text-[var(--foreground)] text-sm">Maintenance Log</h3>
        </div>
        {item.maintenanceLogs.length === 0 ? (
          <div className="px-5 py-6 text-center text-sm text-[var(--muted-foreground)]">No maintenance history.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-neutral-50">
                <tr>
                  <th className="whitespace-nowrap px-5 py-3 text-left text-xs font-medium text-neutral-500">Title</th>
                  <th className="whitespace-nowrap px-5 py-3 text-left text-xs font-medium text-neutral-500">Priority</th>
                  <th className="whitespace-nowrap px-5 py-3 text-left text-xs font-medium text-neutral-500">Status</th>
                  <th className="whitespace-nowrap px-5 py-3 text-left text-xs font-medium text-neutral-500">Requested</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {item.maintenanceLogs.map((m) => (
                  <tr key={m.id}>
                    <td className="px-5 py-3 text-xs">{m.title}</td>
                    <td className="px-5 py-3 text-xs">{m.priority}</td>
                    <td className="px-5 py-3 text-xs">{m.status}</td>
                    <td className="px-5 py-3 text-xs text-[var(--muted-foreground)]">{fmt(m.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
