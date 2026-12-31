import PageHeader from "@/components/layout/PageHeader";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { prisma } from "@/lib/db/prisma";
import { requirePerm } from "@/lib/auth/guards";
import AddItemForm from "@/components/items/AddItemForm";

import { Card } from "@/components/ui/card";

export default async function EditItemPage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  await requirePerm("items:manage");

  const [item, storerooms] = await Promise.all([
    prisma.bookableItem.findUnique({ where: { id: params.id } }),
    // All storerooms (not just active) so an item in a deactivated room keeps it on save.
    prisma.storeroom.findMany({ select: { id: true, name: true, isActive: true }, orderBy: { name: "asc" } }),
  ]);
  if (!item) notFound();

  const defaultValues = {
    name:         item.name,
    description:  item.description ?? "",
    unit:         item.unit,
    requiresBookingTerms: item.requiresBookingTerms,
    requiresItemBookingTerms: item.requiresItemBookingTerms,
    pricePerUnit: item.pricePerUnit.toString(),
    quantity:     item.quantity,
    sortOrder:    item.sortOrder,
    isActive:     item.isActive,
    tags:         item.tags,
    storeroomId:  item.storeroomId,
    isPublic:     item.isPublic,
  };

  return (
    <div className="page-narrow space-y-6">
      <PageHeader
        back={{ href: "/items", label: "Items & packages" }}
        title="Edit item"
        description={item.name}
      />

      <Card className="p-6">
          <AddItemForm itemId={item.id} defaultValues={defaultValues} storerooms={storerooms.map((s) => ({ id: s.id, name: s.isActive ? s.name : `${s.name} (inactive)` }))} />
      </Card>
    </div>
  );
}
