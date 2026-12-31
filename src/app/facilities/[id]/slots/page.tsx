import { ceremonyLabel } from "@/lib/ceremony-labels";
import PageHeader from "@/components/layout/PageHeader";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requirePerm } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import TimeSlotManager from "@/components/facilities/TimeSlotManager";

export default async function FacilitySlotsPage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  await requirePerm("facilities:manage");

  const facility = await prisma.facility.findFirst({
    where: { id: params.id },
    include: {
      timeSlots: {
        where: { isActive: true },
        orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
      },
      pricing: {
        where: { isActive: true },
        select: { category: true },
      },
    },
  });

  if (!facility) notFound();

  const mappedCategories = new Set(facility.pricing.map((p) => p.category));
  const [dbCategories, ceremonyConfigs] = await Promise.all([
    prisma.bookingCategory.findMany({
      where: { isActive: true },
      select: { slug: true, name: true },
      orderBy: { sortOrder: "asc" },
    }),
    // Ceremony venues can also have WEDDING / NAMING time slots.
    prisma.ceremonyVenueConfig.findMany({
      where: { facilityId: params.id, isActive: true },
      select: { type: true },
      orderBy: { type: "asc" },
    }),
  ]);

  const bookingCategories = [
    ...dbCategories
      .filter((c) => mappedCategories.has(c.slug))
      .map((c) => ({ value: c.slug, label: c.name })),
    ...ceremonyConfigs.map((c) => ({
      value: c.type as string,
      label: ceremonyLabel(c.type),
    })),
  ];

  // Serialize Decimal fields so they cross the server→client boundary safely
  const slots = facility.timeSlots.map((s) => ({
    ...s,
    pricePerHourOverride: s.pricePerHourOverride != null ? s.pricePerHourOverride.toString() : null,
  }));

  return (
    <div className="page-narrow-lg space-y-6">
      <PageHeader
        back={{ href: `/facilities/${params.id}`, label: "Facility" }}
        title={`Time slots: ${facility.name}`}
        description="Set when this venue can be booked: fixed slots such as 8 AM – 10 AM, or flexible windows that bookers can divide up."
      />

      <TimeSlotManager facilityId={params.id} initialSlots={slots} bookingCategories={bookingCategories} />
    </div>
  );
}
