import { ceremonyLabel } from "@/lib/ceremony-labels";
import PageHeader from "@/components/layout/PageHeader";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requirePerm } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import BulkSlotClient from "@/components/facilities/BulkSlotClient";

export default async function BulkSlotsPage() {
  await requirePerm("facilities:manage");

  const [facilities, dbCategories, ceremonyConfigs] = await Promise.all([
    prisma.facility.findMany({
      where: { isActive: true },
      include: {
        _count: { select: { timeSlots: { where: { isActive: true } } } },
        pricing: { where: { isActive: true }, select: { category: true } },
      },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    prisma.bookingCategory.findMany({
      where: { isActive: true },
      select: { slug: true, name: true },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.ceremonyVenueConfig.findMany({
      where: { isActive: true },
      select: { facilityId: true, type: true },
    }),
  ]);

  const ceremonyByFacility = new Map<string, string[]>();
  for (const c of ceremonyConfigs) {
    ceremonyByFacility.set(c.facilityId, [...(ceremonyByFacility.get(c.facilityId) ?? []), c.type]);
  }

  const facilityOptions = facilities.map((f) => ({
    id: f.id,
    name: f.name,
    slotCount: f._count.timeSlots,
    categories: [...f.pricing.map((p) => p.category), ...(ceremonyByFacility.get(f.id) ?? [])],
  }));

  const bookingCategories = [
    ...dbCategories.map((c) => ({ value: c.slug, label: c.name })),
    ...(ceremonyConfigs.some((c) => c.type === "WEDDING") ? [{ value: "WEDDING", label: "Wedding" }] : []),
    ...(ceremonyConfigs.some((c) => c.type === "NAMING") ? [{ value: "NAMING", label: ceremonyLabel("NAMING") }] : []),
  ];

  return (
    <div className="page-narrow-lg space-y-6">
      <PageHeader
        back={{ href: "/facilities", label: "Facilities" }}
        title="Bulk time slots"
        description="Create time slots across several facilities at once, or copy one facility's slots to other venues."
      />

      <BulkSlotClient facilities={facilityOptions} bookingCategories={bookingCategories} />
    </div>
  );
}
