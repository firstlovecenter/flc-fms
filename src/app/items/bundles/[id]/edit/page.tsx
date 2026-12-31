import PageHeader from "@/components/layout/PageHeader";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { prisma } from "@/lib/db/prisma";
import { requirePerm } from "@/lib/auth/guards";
import { getBookableItems } from "@/actions/bookable-items.actions";
import AddBundleForm from "@/components/items/AddBundleForm";

import { Card } from "@/components/ui/card";

export default async function EditBundlePage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  await requirePerm("items:manage");

  const [bundle, availableItems] = await Promise.all([
    prisma.bookableBundle.findUnique({
      where: { id: params.id },
      include: { components: { include: { item: true } } },
    }),
    getBookableItems(),
  ]);

  if (!bundle) notFound();

  const defaultValues = {
    name:        bundle.name,
    tagline:     bundle.tagline ?? "",
    description: bundle.description ?? "",
    requiresBookingTerms: bundle.requiresBookingTerms,
    requiresItemBookingTerms: bundle.requiresItemBookingTerms,
    price:       bundle.price.toString(),
    sortOrder:   bundle.sortOrder,
    isActive:    bundle.isActive,
    tags:        bundle.tags,
    components:  bundle.components.map(c => ({
      itemId:   c.itemId,
      quantity: c.quantity,
      label:    c.label ?? "",
    })),
  };

  return (
    <div className="page-narrow space-y-6">
      <PageHeader
        back={{ href: "/items", label: "Items & packages" }}
        title="Edit package"
        description={bundle.name}
      />

      <Card className="p-6">
          <AddBundleForm
            bundleId={bundle.id}
            availableItems={availableItems}
            defaultValues={defaultValues}
          />
      </Card>
    </div>
  );
}
