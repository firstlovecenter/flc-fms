import "server-only";
import { prisma } from "@/lib/db/prisma";
import { CORPORATE_CATEGORY } from "@/lib/corporate";

/** False while staff have the Corporate category switched off. */
export async function isCorporateBookingOpen(): Promise<boolean> {
  const category = await prisma.bookingCategory.findFirst({
    where: { slug: CORPORATE_CATEGORY, isActive: true },
    select: { id: true },
  });
  return category !== null;
}

/**
 * Venues a company can book online now, in the shape the booking form takes.
 * A venue counts only once staff have set its corporate price.
 */
export async function getCorporateBookableVenues() {
  if (!(await isCorporateBookingOpen())) return [];

  const venues = await prisma.facility.findMany({
    where: {
      isActive: true,
      deletedAt: null,
      underMaintenance: false,
      pricing: { some: { category: CORPORATE_CATEGORY, isActive: true, price: { gt: 0 } } },
    },
    select: {
      id: true,
      name: true,
      description: true,
      capacity: true,
      requiresBookingTerms: true,
      requiresItemBookingTerms: true,
      acUsageFee: true,
      amenities: true,
      availableDays: true,
      pricing: { where: { category: CORPORATE_CATEGORY }, select: { price: true } },
    },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });

  return venues.map(({ pricing, acUsageFee, ...venue }) => ({
    ...venue,
    acUsageFee: Number(acUsageFee),
    pricePerHour: Number(pricing[0].price).toString(),
  }));
}

/** Every open venue for the corporate listing. `price` is for one hour, null until staff set it. */
export async function getCorporateListing() {
  if (!(await isCorporateBookingOpen())) return [];

  const venues = await prisma.facility.findMany({
    where: { isActive: true, deletedAt: null },
    select: {
      id: true,
      name: true,
      description: true,
      capacity: true,
      images: true,
      amenities: true,
      underMaintenance: true,
      pricing: {
        where: { category: CORPORATE_CATEGORY, isActive: true, price: { gt: 0 } },
        select: { price: true, fullDayPrice: true },
      },
    },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });

  return venues
    .map(({ pricing: [pricing], ...venue }) => ({
      ...venue,
      price: pricing ? Number(pricing.price) : null,
      fullDayPrice: pricing?.fullDayPrice ? Number(pricing.fullDayPrice) : null,
    }))
    .sort((a, b) => Number(a.price === null) - Number(b.price === null));
}
