"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db/prisma";
import { requirePerm } from "@/lib/auth/guards";
import { auditLog } from "@/lib/audit";
import { CORPORATE_CATEGORY } from "@/lib/corporate";

/** Regular bookings' category, whose hours a venue's first corporate slots copy. */
const REGULAR_CATEGORY = "GENERAL";

const PriceRowSchema = z
  .object({
    facilityId: z.string().min(1),
    price: z.number().positive("Donations must be more than 0.").max(99_999_999.99).multipleOf(0.01).nullable(),
    offered: z.boolean(),
  })
  .refine((row) => !row.offered || row.price !== null, "Set a donation before offering a venue to companies.");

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
      pricing: { where: { category: CORPORATE_CATEGORY }, select: { price: true, isActive: true } },
      _count: { select: { timeSlots: { where: { category: CORPORATE_CATEGORY, isActive: true } } } },
    },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
  return venues.map(({ pricing: [pricing], _count, ...venue }) => ({
    ...venue,
    price: pricing ? Number(pricing.price) : null,
    offered: pricing?.isActive ?? false,
    slotCount: _count.timeSlots,
  }));
}

/**
 * Saves the rows staff changed, all or none. A venue offered for the first time
 * takes its regular opening hours as its corporate time slots, so it can be
 * booked straight away; staff can change those on the venue's time slots page.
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
          select: { facilityId: true, price: true, isActive: true },
        })
      ).map((p) => [p.facilityId, { price: Number(p.price), isActive: p.isActive }]),
    );
    const saved: { facilityId: string; before: { price: number; isActive: boolean } | undefined; after: { price: number; isActive: boolean } }[] = [];

    for (const { facilityId, price, offered } of rows) {
      const before = existing.get(facilityId);
      const after = { price: price ?? before?.price ?? 0, isActive: offered };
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

      const regular = await tx.facilityTimeSlot.findMany({
        where: { facilityId, category: REGULAR_CATEGORY, isActive: true },
        select: { dayOfWeek: true, startTime: true, endTime: true, label: true, isFlexible: true, maxBookings: true },
      });
      await tx.facilityTimeSlot.createMany({
        data: regular.map((slot) => ({ ...slot, facilityId, category: CORPORATE_CATEGORY })),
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
