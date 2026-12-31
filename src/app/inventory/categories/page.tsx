import { Tag } from "lucide-react";
import { requirePerm } from "@/lib/auth/guards";
import { getInventoryCategories } from "@/actions/inventory.actions";
import InventoryCategoryManager from "@/components/inventory/InventoryCategoryManager";
import PageHeader from "@/components/layout/PageHeader";

export default async function InventoryCategoriesPage() {
  const session = await requirePerm("inventory:manage");
  const canManage = session.role === "SUPER_ADMIN" || (session.authContext?.permissions["inventory:manage"] ?? false);
  const categories = await getInventoryCategories();

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        variant="hero"
        eyebrow="Inventory · Categories"
        title="Item Categories"
        description={`${categories.length} categor${categories.length !== 1 ? "ies" : "y"} · Organise inventory by type`}
        className="relative z-10"
        actions={<Tag size={20} className="text-[color-mix(in_oklab,var(--brand)_70%,transparent)]" />}
      />

      {/* Manager */}
      <InventoryCategoryManager initialCategories={categories} canManage={canManage} />
    </div>
  );
}
