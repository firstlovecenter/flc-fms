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
    <div className="space-y-5">
      <PageHeader
        back={{ href: "/inventory", label: "Inventory" }}
        title="Item categories"
        description={`${categories.length} categor${categories.length !== 1 ? "ies" : "y"} for sorting inventory by type`}
      />

      {/* Manager */}
      <InventoryCategoryManager initialCategories={categories} canManage={canManage} />
    </div>
  );
}
