import { requirePerm } from "@/lib/auth/guards";
import { getBookableItems } from "@/actions/bookable-items.actions";
import AddBundleForm from "@/components/items/AddBundleForm";
import PageHeader from "@/components/layout/PageHeader";

import { Card } from "@/components/ui/card";

export default async function NewBundlePage() {
  await requirePerm("items:manage");
  const items = await getBookableItems();

  return (
    <div className="page-narrow space-y-6">
      <PageHeader
        back={{ href: "/items", label: "Items & packages" }}
        title="Create package"
        description="Combine multiple items into a single curated package with a flat rate price."
      />
      <Card className="p-6">
        <AddBundleForm availableItems={items} />
      </Card>
    </div>
  );
}
