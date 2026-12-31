"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db/prisma";
import { requirePerm } from "@/lib/auth/guards";
import { auditLog } from "@/lib/audit";
import { CORPORATE_CATEGORY } from "@/lib/corporate";

const DonationSchema = z.number().positive("Donations must be more than 0.").max(99_999_999.99).multipleOf(0.01).nullable();

const PriceRowSchema = z
  .object({
    facilityId: z.string().min(1),
    /** For one hour. */
    price: DonationSchema,
    /** For the whole day; null when the venue does not offer that. */
    fullDayPrice: DonationSchema,
    offered: z.boolean(),
  })
  .refine((row) => !row.offered || row.price !== null, "Set a donation per hour before offering a venue to companies.")
  .refine(
    ({ price, fullDayPrice }) => fullDayPrice === null || (price !== null && fullDayPrice >= price),
    "A full day donation needs a donation per hour, and cannot be less than it.",
  );

type SavedPrice = { price: number; fullDayPrice: number | null; isActive: boolean };
const amountOrNull = (amount: unknown) => (amount === null ? null : Number(amount));

const PriceListSchema = z.array(PriceRowSchema).min(1).max(500);

/** What companies pay at each venue, for the admin price list. */
export async function getCorporatePriceList() {
  await requirePerm("facilities:manage");
  const venues = await prisma.facility.findMany({
    where: { isActive: true, deletedAt: null },
    select: {
      id: true,
      name: true,
      capacity: true,
      pricing: { where: { category: CORPORATE_CATEGORY }, select: { price: true, fullDayPrice: true, isActive: true } },
      _count: { select: { timeSlots: { where: { category: CORPORATE_CATEGORY, isActive: true } } } },
    },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
  return venues.map(({ pricing: [pricing], _count, ...venue }) => ({
    ...venue,
    price: pricing ? Number(pricing.price) : null,
    fullDayPrice: pricing ? amountOrNull(pricing.fullDayPrice) : null,
    offered: pricing?.isActive ?? false,
    slotCount: _count.timeSlots,
  }));
}

/**
 * Saves the rows staff changed, all or none. A venue offered for the first time
 * gets corporate hours for each day it opens, from its opening to its closing
 * time, so it can be booked straight away; staff can change those hours on the
 * venue's time slots page. Regular slots are not copied: they are short, fixed
 * windows, mostly in the evening, and companies book by the hour.
 */
export async function saveCorporatePrices(input: z.input<typeof PriceListSchema>) {
  const session = await requirePerm("facilities:manage");
  const parsed = PriceListSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the donations and try again." };

  const rows = parsed.data;
  const ids = rows.map((row) => row.facilityId);
  if (new Set(ids).size !== ids.length) return { error: "Each venue can only appear once." };

  const known = await prisma.facility.count({ where: { id: { in: ids }, isActive: true, deletedAt: null } });
  if (known !== ids.length) return { error: "One of these venues is no longer active. Refresh the page and try again." };

  const changes = await prisma.$transaction(async (tx) => {
    const existing = new Map(
      (
        await tx.facilityPricing.findMany({
          where: { facilityId: { in: ids }, category: CORPORATE_CATEGORY },
          select: { facilityId: true, price: true, fullDayPrice: true, isActive: true },
        })
      ).map((p): [string, SavedPrice] => [
        p.facilityId,
        { price: Number(p.price), fullDayPrice: amountOrNull(p.fullDayPrice), isActive: p.isActive },
      ]),
    );
    const saved: { facilityId: string; before: SavedPrice | undefined; after: SavedPrice }[] = [];

    for (const { facilityId, price, fullDayPrice, offered } of rows) {
      const before = existing.get(facilityId);
      const after = { price: price ?? before?.price ?? 0, fullDayPrice, isActive: offered };
      if (!before && price === null) continue;

      await tx.facilityPricing.upsert({
        where: { facilityId_category: { facilityId, category: CORPORATE_CATEGORY } },
        create: { facilityId, category: CORPORATE_CATEGORY, ...after },
        update: after,
      });
      saved.push({ facilityId, before, after });

      // Counts removed slots too, so staff who cleared them do not get them back.
      const hadSlots = await tx.facilityTimeSlot.count({ where: { facilityId, category: CORPORATE_CATEGORY } });
      if (!offered || hadSlots > 0) continue;

      const { availableDays, availableFrom, availableTo } = await tx.facility.findUniqueOrThrow({
        where: { id: facilityId },
        select: { availableDays: true, availableFrom: true, availableTo: true },
      });
      if (availableFrom === availableTo) continue;
      await tx.facilityTimeSlot.createMany({
        data: availableDays.map((dayOfWeek) => ({
          facilityId,
          category: CORPORATE_CATEGORY,
          dayOfWeek,
          startTime: availableFrom,
          endTime: availableTo,
          label: "Corporate hours",
          isFlexible: true,
        })),
      });
    }
    return saved;
  });

  for (const { facilityId, before, after } of changes) {
    auditLog({
      userId: session.sub,
      action: "UPDATE_CORPORATE_PRICE",
      entity: "Facility",
      entityId: facilityId,
      before,
      after,
    });
  }
  revalidatePath("/facilities", "layout");
  revalidatePath("/catalog");
  revalidatePath("/");
  return { success: true as const, saved: changes.length };
}
