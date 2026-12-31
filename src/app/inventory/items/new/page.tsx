import { requirePerm } from "@/lib/auth/guards";
import { getInventoryCategories } from "@/actions/inventory.actions";
import InventoryItemForm from "@/components/inventory/InventoryItemForm";
import PageHeader from "@/components/layout/PageHeader";
import { Card } from "@/components/ui/card";

export default async function NewInventoryItemPage() {
  await requirePerm("inventory:manage");
  const categories = await getInventoryCategories();

  return (
    <div className="page-narrow space-y-6">
      <PageHeader
        back={{ href: "/inventory/items", label: "Inventory items" }}
        title="Add item"
        description="Register a new inventory item: equipment, furniture or anything else you keep track of."
      />
      <Card className="p-6">
        <InventoryItemForm categories={categories} />
      </Card>
    </div>
  );
}
