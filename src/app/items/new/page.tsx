import { requirePerm } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import AddItemForm from "@/components/items/AddItemForm";
import PageHeader from "@/components/layout/PageHeader";

import { Card } from "@/components/ui/card";

export default async function NewItemPage() {
  await requirePerm("items:manage");
  const storerooms = await prisma.storeroom.findMany({
    where: { isActive: true }, select: { id: true, name: true }, orderBy: { name: "asc" },
  });
  return (
    <div className="page-narrow space-y-6">
      <PageHeader
        back={{ href: "/items", label: "Items & packages" }}
        title="Add bookable item"
        description="Single items guests can borrow for their events, such as chairs, tables, tents and audio equipment."
      />
      <Card className="p-6">
        <AddItemForm storerooms={storerooms} />
      </Card>
    </div>
  );
}
