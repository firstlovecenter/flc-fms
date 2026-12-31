"use server";

import { z } from "zod";
import {
  CORPORATE_CATEGORY,
  CorporateDetailsSchema,
  bookerWithOrganisation,
  corporateBookingError,
  isCorporateCategory,
} from "@/lib/corporate";
import { acArrangement, needsAc } from "@/lib/air-conditioning";
import { corporateDonation, corporateFullDay, rangeOf } from "@/lib/corporate-hours";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db/prisma";
import { getSession } from "@/lib/auth/session";
import { requirePerm, requirePatron } from "@/lib/auth/guards";
import { getStaffAuthContext, ctxHasPermission } from "@/lib/permissions/session";
import { auditLog } from "@/lib/audit";
import { rateLimit } from "@/lib/redis";
import { headers } from "next/headers";
import { sendBookingConfirmationEmail, sendBookingApprovedEmail, sendBookingRejectedEmail, sendBookingCancelledEmail, sendBookingCompletedEmail } from "@/lib/notifications/email";
import { notifyBookingApproved, notifyBookingRejected, notifyBookingConfirmation, notifyBookingCancelled, notifyBookingCompleted, notifyFMBookingPending } from "@/lib/notifications/sms";
import { sendPushToPatron, sendPushToUser, sendPushToAllStaff } from "@/lib/notifications/push";
import { staffPhonesWithPermission } from "@/lib/notifications/recipients";
import { getFacilityMaintenanceConflict } from "./maintenance.actions";
import { timeRangeContains } from "@/lib/time-utils";
import { CeremonyDetailsSchema, isCeremonyCategory, isCeremonyDay } from "@/lib/ceremony-utils";
import {
  MAX_BOOKING_ADVANCE_ERROR,
  MAX_BOOKING_ADVANCE_HOURS,
  MAX_CEREMONY_BOOKING_ADVANCE_ERROR,
  MAX_CEREMONY_BOOKING_ADVANCE_HOURS,
} from "@/lib/booking-window";

type AgreementTerm = "BOOKING_TERMS" | "ITEM_BOOKING_TERMS";

function bookingValidationError(result: z.SafeParseError<unknown>) {
  return result.error.issues[0]?.message ?? "Please review the booking details and try again.";
}

// Prisma interactive-transaction client type
type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

const BookingFieldsSchema = z.object({
  facilityId:  z.string().min(1, "Facility is required"),
  category:    z.string().min(1, "Category is required"),
  title:       z.string().min(2).max(200),
  description: z.string().optional(),
  startTime:   z.coerce.date(),
  endTime:     z.coerce.date(),
  useAirConditioner: z.boolean().optional().default(false),
  notes:       z.string().optional(),
  acceptedTerms: z.array(z.enum(["BOOKING_TERMS", "ITEM_BOOKING_TERMS"]))
    .optional()
    .default([]),
  ceremonyDetails: CeremonyDetailsSchema.optional(),
  corporateDetails: CorporateDetailsSchema.optional(),
  ceremonyCodeId: z.string().optional(),
  contactPhone: z.string().optional(),
  confirmOwnContactEmail: z.boolean().optional().default(false),
  // Manager-only price controls (createStaffBooking ignores these unless the
  // session is auto-approve-eligible — see isAutoApprovedBooking).
  waiveBilling: z.boolean().optional().default(false),
  overrideAmount: z.coerce.number().nonnegative().optional(),
});

const endAfterStartRefine = {
  refine: (d: { startTime: Date; endTime: Date }) => d.endTime > d.startTime,
  message: "End time must be after start time" as const,
  path: ["endTime"] as const,
};

const BookingBaseSchema = BookingFieldsSchema.refine(
  endAfterStartRefine.refine,
  { message: endAfterStartRefine.message, path: [...endAfterStartRefine.path] },
);

const BookingCreateSchema = BookingFieldsSchema.extend({
  contactEmail: z.string().min(1, "Email is required").email("Enter a valid email"),
}).refine(
  endAfterStartRefine.refine,
  { message: endAfterStartRefine.message, path: [...endAfterStartRefine.path] },
);

// Lead-time enforcement: bookings limited to 30 days ahead
const LEAD_TIME_HOURS = MAX_BOOKING_ADVANCE_HOURS;
const MIN_LEAD_TIME_HOURS = 0; // Start booking immediately (next available slot)

function hasPrivilegedBooking(session: { role: string; authContext?: { permissions: Record<string, boolean> } | null }) {
  if (session.role === "SUPER_ADMIN") return true;
  return session.authContext?.permissions["bookings:approve"] ?? false;
}

// Deliberately narrower than "can approve bookings" — being granted
// bookings:approve (e.g. to review other people's requests) does not by
// itself mean this staff member's own bookings should skip review. Only
// Facility Managers, Super Admins, and staff explicitly granted the dedicated
// bookings:auto_approve permission (seeded true for the Booking Manager
// preset) get this — which also gates the price-waive/override controls,
// since those bookings skip the approval screen's own waive option entirely.
function isAutoApprovedBooking(session: { role: string; authContext?: { permissions: Record<string, boolean> } | null }) {
  if (session.role === "SUPER_ADMIN" || session.role === "FACILITY_MANAGER") return true;
  return session.authContext?.permissions["bookings:auto_approve"] ?? false;
}

function violatesLeadTime(startTime: Date, hours = LEAD_TIME_HOURS) {
  const now = Date.now();
  const bookingTime = startTime.getTime();
  // Violates if booking is in the past or more than 30 days ahead
  return bookingTime < now || bookingTime > now + hours * 3_600_000;
}

function getMissingFacilityTerms(
  facility: { requiresBookingTerms: boolean; requiresItemBookingTerms: boolean },
  acceptedTerms: AgreementTerm[]
) {
  const accepted = new Set(acceptedTerms);
  const missing: AgreementTerm[] = [];
  if (facility.requiresBookingTerms && !accepted.has("BOOKING_TERMS")) {
    missing.push("BOOKING_TERMS");
  }
  if (facility.requiresItemBookingTerms && !accepted.has("ITEM_BOOKING_TERMS")) {
    missing.push("ITEM_BOOKING_TERMS");
  }
  return missing;
}

/**
 * Acquires a PostgreSQL advisory lock scoped to a facility for the duration
 * of the current transaction. Prevents concurrent bookings racing past the
 * conflict check on the same facility.
 */
async function acquireFacilityLock(tx: Tx, facilityId: string) {
  // Convert facilityId string into a deterministic 64-bit integer for pg_advisory_xact_lock.
  // We fold the first 8 bytes of the CUID/UUID into an int8 via BigInt to avoid collisions.
  const hash = facilityId.split("").reduce((acc, ch) => (acc * 31n + BigInt(ch.charCodeAt(0))) & 0xFFFFFFFFFFFFFFFFn, 0n);
  const lockId = BigInt.asIntN(64, hash);
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(${lockId})`;
}

function toTimeString(date: Date) {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

async function findApplicableTimeSlot(
  db: Tx | typeof prisma,
  facilityId: string,
  category: string,
  startTime: Date,
  endTime: Date,
) {
  const dayOfWeek = startTime.getDay();
  const start = toTimeString(startTime);
  const end = toTimeString(endTime);

  // Fetch all active slots for this day/category, then check containment in JS
  // so overnight slots (e.g. 22:00→04:00) are handled correctly.
  const candidates = await db.facilityTimeSlot.findMany({
    where: {
      facilityId,
      dayOfWeek,
      category,
      isActive: true,
    },
    orderBy: { startTime: "asc" },
  });

  return candidates.find((slot) =>
    timeRangeContains(slot.startTime, slot.endTime, start, end),
  ) ?? null;
}

/**
 * Computes the booking amount for a facility + category + time range.
 * Accepts either the global prisma client or a transaction client so it can
 * be called both inside and outside of a transaction.
 *
 * Pricing resolution order:
 *  1. slot.isFree → $0 base (+ optional AC fee)
 *  2. slot.pricePerHourOverride → use override rate
 *  3. FacilityPricing.price → use category base rate
 *  4. FacilityPricing.freeDays → zero out if booking day is in freeDays
 *
 * Every category is a flat amount for one slot, except Corporate, which is by
 * the hour or for the full day.
 */
async function computeConfiguredBookingAmount(
  db: Tx | typeof prisma,
  facilityId: string,
  category: string,
  startTime: Date,
  endTime: Date,
  // AC is recorded via acRequested but paid as a cash donation at Front Office — never billed online.
  _useAirConditioner = false,
) {
  const [pricing, activeCategory] = await Promise.all([
    db.facilityPricing.findFirst({
      where: {
        facilityId,
        category,
        isActive: true,
      },
    }),
    db.bookingCategory.findFirst({ where: { slug: category, isActive: true }, select: { id: true } }),
  ]);

  if (!activeCategory) return { error: "This booking category is no longer available." as const };
  if (!pricing) return { error: "No donation set for this booking category." as const };

  if (isCorporateCategory(category)) return computeCorporateAmount(db, facilityId, pricing, startTime, endTime);

  const slot = await findApplicableTimeSlot(db, facilityId, category, startTime, endTime);
  if (!slot) return { error: "No category-specific slot mapping found for the selected date/time." as const };

  if (slot.isFree) {
    return { totalAmount: 0, unitPrice: 0, pricingSource: "SLOT_FREE" as const };
  }

  const day = startTime.getDay();
  const unitPrice =
    slot.pricePerHourOverride != null
      ? Number(slot.pricePerHourOverride)
      : Number(pricing.price);

  // Zero out base amount only for explicitly configured free days (per-category setting).
  // NOTE: Weekdays are NOT automatically free — pricing must be configured via freeDays
  // or a slot-level isFree/pricePerHourOverride.
  const baseAmount = pricing.freeDays.includes(day) ? 0 : unitPrice;
  const pricingSource = slot.pricePerHourOverride != null ? "SLOT_OVERRIDE" as const : "CATEGORY_BASE" as const;

  return { totalAmount: baseAmount, unitPrice: baseAmount, pricingSource };
}

async function computeCorporateAmount(
  db: Tx | typeof prisma,
  facilityId: string,
  pricing: { price: unknown; fullDayPrice: unknown; freeDays: number[] },
  startTime: Date,
  endTime: Date,
) {
  const dayOfWeek = startTime.getDay();
  const slots = await db.facilityTimeSlot.findMany({
    where: { facilityId, category: CORPORATE_CATEGORY, dayOfWeek, isActive: true },
  });
  const free = pricing.freeDays.includes(dayOfWeek);
  const donation = corporateDonation(
    {
      windows: slots.map((slot) => ({
        startTime: slot.startTime,
        endTime: slot.endTime,
        maxBookings: slot.maxBookings,
        hourly: free || slot.isFree ? 0 : Number(slot.pricePerHourOverride ?? pricing.price),
      })),
      fullDay: corporateFullDay(pricing, dayOfWeek),
    },
    rangeOf(startTime, endTime),
  );
  if ("error" in donation) return { error: donation.error };
  return { totalAmount: donation.total, unitPrice: donation.unit, pricingSource: donation.source };
}

/**
 * Inside a transaction (after acquiring the advisory lock), count how many
 * active bookings already overlap with the requested time window.
 * Returns the count. Caller compares against the slot's maxBookings.
 */
async function countOverlappingBookings(
  tx: Tx,
  facilityId: string,
  startTime: Date,
  endTime: Date,
  excludeId?: string,
) {
  return tx.booking.count({
    where: {
      facilityId,
      deletedAt: null,
      status: { in: ["PENDING", "APPROVED"] },
      ...(excludeId ? { NOT: { id: excludeId } } : {}),
      AND: [
        { startTime: { lt: endTime } },
        { endTime:   { gt: startTime } },
      ],
    },
  });
}

// ── Create booking (staff) ────────────────────────────────────────────────────

export async function createStaffBooking(data: z.input<typeof BookingCreateSchema>) {
  const session  = await requirePerm("bookings:create");
  const parsed = BookingCreateSchema.safeParse(data);
  if (!parsed.success) return { error: bookingValidationError(parsed) };
  const validated = parsed.data;

  if (
    validated.contactEmail.trim().toLowerCase() === session.email.trim().toLowerCase() &&
    !validated.confirmOwnContactEmail
  ) {
    return { error: "This is your staff email. Confirm that it should be used as the contact for this staff booking." };
  }

  // The contact must be reachable by both channels — email and SMS.
  if (!validated.contactPhone?.trim()) {
    return { error: "A contact phone number is required." };
  }

  // Rate limit: 20 booking creations per staff member per 10 minutes
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0] ?? session.sub;
  const { allowed: rlAllowed } = await rateLimit(`booking_create:${session.sub}:${ip}`, 20, 600);
  if (!rlAllowed) return { error: "Too many booking requests. Please wait a few minutes." };

  // Mondays are restricted for non-manager roles
  if (validated.startTime.getDay() === 1 && !hasPrivilegedBooking(session)) {
    return { error: "Bookings cannot be made on Mondays. The office is closed on Mondays." };
  }

  const wantsCeremonyBooking = isCeremonyCategory(validated.category);
  if (
    violatesLeadTime(validated.startTime, wantsCeremonyBooking ? MAX_CEREMONY_BOOKING_ADVANCE_HOURS : LEAD_TIME_HOURS) &&
    !hasPrivilegedBooking(session)
  ) {
    return { error: wantsCeremonyBooking ? MAX_CEREMONY_BOOKING_ADVANCE_ERROR : MAX_BOOKING_ADVANCE_ERROR };
  }

  const facility = await prisma.facility.findFirst({
    where: { id: validated.facilityId, isActive: true },
  });
  if (!facility) return { error: "The selected venue is no longer available. Please choose another venue." };

  const corporateError = corporateBookingError(validated, facility);
  if (corporateError) return { error: corporateError };

  const missingTerms = getMissingFacilityTerms(facility, validated.acceptedTerms ?? []);
  if (missingTerms.includes("BOOKING_TERMS")) {
    return { error: "You must agree to Booking Terms and Conditions before creating this booking." };
  }
  if (missingTerms.includes("ITEM_BOOKING_TERMS")) {
    return { error: "You must agree to Item Booking Terms before creating this booking." };
  }

  // Hard-lock: emergency maintenance (no scheduled window)
  if (facility.underMaintenance) {
    return { error: "This facility is currently under emergency maintenance and cannot be booked." };
  }

  // Scheduled maintenance: only blocked for the specific date window
  const maintConflict = await getFacilityMaintenanceConflict(
    validated.facilityId,
    validated.startTime,
    validated.endTime,
  );
  if (maintConflict) {
    const fmt = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
    return {
      error: `This facility is scheduled for maintenance from ${fmt(maintConflict.scheduledStart!)} to ${fmt(maintConflict.scheduledEnd!)}. Please choose dates outside this window.`,
    };
  }

  // Ceremony-day exclusivity: WEDDING/NAMING categories only on designated ceremony
  // days; every other category is never allowed on a ceremony day.
  const dayIsCeremonyDay = await isCeremonyDay(prisma, validated.startTime);
  if (wantsCeremonyBooking && !dayIsCeremonyDay) {
    return { error: "Wedding and baby naming ceremony bookings can only be made on designated ceremony days." };
  }
  if (!wantsCeremonyBooking && dayIsCeremonyDay) {
    return { error: "This date is reserved for ceremony bookings. Please choose a different date." };
  }

  // The contact email identifies who this booking is actually for. If it matches an
  // existing member account, link that patron to the booking so all booking notices
  // (confirmation, approval, rejection, cancellation, completion) reach them instead
  // of the staff member who entered the booking. This link is for notification
  // purposes only — patron-facing screens and self-service actions (cancel,
  // check-in) explicitly exclude staff-created bookings (see userId: null guards),
  // since a typed contact email is not proof the account owner consented to it.
  const contactPatron = await prisma.user.findFirst({
    where: { email: { equals: validated.contactEmail.trim(), mode: "insensitive" }, isPatron: true },
  });

  // Wrap conflict check + pricing computation + booking creation in a single transaction
  // with an advisory lock to prevent race conditions on concurrent bookings.
  type TxResult =
    | { booking: Awaited<ReturnType<typeof prisma.booking.create>> & { facility: { name: string } | null; user: { name: string; phone: string | null; email: string } | null; patron: { name: string; phone: string | null; email: string } | null } }
    | { error: string };

  const txResult: TxResult = await prisma.$transaction(async (tx): Promise<TxResult> => {
    await acquireFacilityLock(tx, validated.facilityId);

    // Ceremony booking (staff bypass — no code required)
    const isCeremonyBooking = !!validated.ceremonyDetails;
    let ceremonyPrice: number | null = null;
    let codeRecord: Awaited<ReturnType<typeof tx.ceremonyBookingCode.findFirst>> = null;
    if (validated.ceremonyCodeId) {
      codeRecord = await tx.ceremonyBookingCode.findFirst({
        where: { id: validated.ceremonyCodeId, status: "ACTIVE" },
      });
      if (!codeRecord || (codeRecord.expiresAt && codeRecord.expiresAt < new Date())) {
        return { error: "Invalid or expired ceremony code." };
      }
      if (codeRecord.ceremonyType !== validated.category.toUpperCase()) {
        return { error: "This donation code is for a different ceremony type." };
      }
      if (codeRecord.facilityId && codeRecord.facilityId !== validated.facilityId) {
        return { error: "This donation code was issued for a different venue." };
      }
    }
    if (isCeremonyBooking) {
      if (codeRecord?.amountPaid != null) {
        ceremonyPrice = Number(codeRecord.amountPaid);
      } else {
        const ctype = (validated.category?.toUpperCase() ?? "WEDDING") as "WEDDING" | "NAMING";
        const cfg = await tx.ceremonyVenueConfig.findUnique({
          where: { facilityId_type: { facilityId: validated.facilityId, type: ctype } },
        });
        ceremonyPrice = cfg ? Number(cfg.price) : 0;
      }
    }

    let totalAmount: number;
    let unitPrice: number;
    let pricingSource: string;

    if (ceremonyPrice !== null) {
      totalAmount   = ceremonyPrice;
      unitPrice     = ceremonyPrice;
      pricingSource = "CEREMONY_CONFIG";
    } else {
      // Recompute price inside the lock so it reflects any pricing changes
      // that may have occurred between the pre-flight checks above and now.
      const amountResult = await computeConfiguredBookingAmount(
        tx,
        validated.facilityId,
        validated.category,
        validated.startTime,
        validated.endTime,
        validated.useAirConditioner,
      );
      if ("error" in amountResult) return { error: amountResult.error! };
      totalAmount   = amountResult.totalAmount;
      unitPrice     = amountResult.unitPrice;
      pricingSource = amountResult.pricingSource;
    }

    // Facility/Booking Managers and Super Admins can waive or set a custom price
    // at creation time. Their bookings auto-approve immediately, so they never
    // see the approval screen's own waive-billing option — this is their only chance.
    let isBillingWaived = false;
    if (isAutoApprovedBooking(session)) {
      if (validated.waiveBilling) {
        totalAmount = 0;
        unitPrice = 0;
        pricingSource = "MANAGER_WAIVED";
        isBillingWaived = true;
      } else if (validated.overrideAmount != null) {
        totalAmount = validated.overrideAmount;
        unitPrice = validated.overrideAmount;
        pricingSource = "MANAGER_OVERRIDE";
      }
    }

    // Check capacity: count overlapping bookings and compare to slot's maxBookings.
    // Runs for BOTH ceremony and regular staff bookings (previously skipped for ceremonies).
    const slot = await findApplicableTimeSlot(tx, validated.facilityId, validated.category, validated.startTime, validated.endTime);
    const maxAllowed = slot?.maxBookings ?? 1;
    const overlapCount = await countOverlappingBookings(tx, validated.facilityId, validated.startTime, validated.endTime);
    if (overlapCount >= maxAllowed) {
      return { error: overlapCount >= 1 ? "This time slot is fully booked." : "Facility already has a booking for that time slot." };
    }

    // Only Facility/Booking Managers and Super Admins are trusted to self-approve.
    const autoApproved = isAutoApprovedBooking(session);

    const booking = await tx.booking.create({
      data: {
        facilityId:   validated.facilityId,
        userId:       session.sub,
        patronId:     contactPatron?.id,
        category:     validated.category,
        title:        validated.title,
        description:  validated.description,
        startTime:    validated.startTime,
        endTime:      validated.endTime,
        acRequested:  needsAc(validated.category, validated.useAirConditioner),
        notes:        [validated.notes, `Contact email: ${validated.contactEmail}`, `Contact phone: ${validated.contactPhone}`].filter(Boolean).join("\n") || null,
        totalAmount,
        resolvedUnitPrice: unitPrice,
        resolvedPricingSource: pricingSource,
        isBillingWaived,
        ceremonyDetails: validated.ceremonyDetails ?? undefined,
        corporateDetails: validated.corporateDetails ?? undefined,
        status:       autoApproved ? "APPROVED" : "PENDING",
        // A booking that auto-approves has, in effect, been self-approved by its creator.
        ...(autoApproved ? { approvedById: session.sub, approvedAt: new Date() } : {}),
      },
      include: { facility: true, user: true, patron: true },
    });

    // Staff may optionally attach a ceremony code; consume it if provided.
    if (validated.ceremonyCodeId && codeRecord) {
      await tx.ceremonyBookingCode.update({
        where: { id: validated.ceremonyCodeId },
        data: { status: "USED", usedAt: new Date(), bookingId: booking.id },
      });
    }

    return { booking };
  });

  if ("error" in txResult) return { error: txResult.error };
  const { booking } = txResult;
  const contactName = booking.patron?.name ?? "there";
  const isApproved  = booking.status === "APPROVED";

  // The contact (matched member, if any) is who the booking is actually for — they
  // always get an email and SMS, worded to match the actual outcome (approved vs
  // pending). The staff member who entered the booking gets a lightweight receipt
  // instead, since they already see the result in the app.
  await Promise.allSettled([
    isApproved
      ? notifyBookingApproved({
          phone:        validated.contactPhone!,
          bookingTitle: booking.title,
          startTime:    booking.startTime,
        })
      : notifyBookingConfirmation({
          phone:        validated.contactPhone!,
          bookingTitle: booking.title,
          startTime:    booking.startTime,
          facilityName: booking.facility?.name ?? "N/A",
        }),
    isApproved
      ? sendBookingApprovedEmail({
          to:           validated.contactEmail,
          name:         contactName,
          bookingTitle: booking.title,
          facilityName: booking.facility?.name ?? "N/A",
          startTime:    booking.startTime,
          totalAmount:  Number(booking.totalAmount),
          ac:  acArrangement(booking),
        })
      : sendBookingConfirmationEmail({
          to:           validated.contactEmail,
          name:         contactName,
          bookingTitle: booking.title,
          facilityName: booking.facility?.name ?? "N/A",
          startTime:    booking.startTime,
          endTime:      booking.endTime,
          totalAmount:  Number(booking.totalAmount),
          ac:  acArrangement(booking),
        }),
    ...(contactPatron ? [sendPushToPatron(contactPatron.id, {
      title: isApproved ? "Booking Approved ✓" : "Booking Request Submitted",
      body:  isApproved
        ? `Your booking "${booking.title}" was automatically approved.`
        : `Your booking "${booking.title}" has been submitted for review.`,
      url:  "/patron/bookings",
      tag:  `booking-created-patron-${booking.id}`,
    })] : []),
    sendPushToUser(session.sub, {
      title: isApproved ? "Booking Created ✓" : "Booking Submitted",
      body:  isApproved
        ? `"${booking.title}" was created and automatically approved.`
        : `"${booking.title}" has been submitted for review.`,
      url:  `/bookings/${booking.id}`,
      tag:  `booking-created-staff-${booking.id}`,
    }),
    ...(booking.status === "PENDING" ? [
      (async () => {
        const fms = await staffPhonesWithPermission("bookings:approve");
        await Promise.allSettled(
          fms.filter(fm => fm.phone).map(fm => notifyFMBookingPending({
            phone:        fm.phone!,
            bookedBy:     booking.user?.name ?? "Staff",
            bookingTitle: booking.title,
            facilityName: booking.facility?.name ?? "N/A",
            startTime:    booking.startTime,
          }))
        );
      })(),
      sendPushToAllStaff({
        title: "New Booking Pending Approval",
        body:  `${booking.user?.name ?? "Staff"} submitted "${booking.title}". Pending your approval.`,
        url:   `/bookings/${booking.id}`,
        tag:   `booking-pending-${booking.id}`,
      }),
    ] : []),
  ]);

  auditLog({ userId: session.sub, action: "CREATE_BOOKING", entity: "Booking", entityId: booking.id, after: booking });
  revalidatePath("/bookings");
  return { success: true, booking };
}

// ── Create booking (patron) ───────────────────────────────────────────────────

export async function createPatronBooking(data: z.input<typeof BookingCreateSchema>) {
  const session  = await requirePatron();
  const parsed = BookingCreateSchema.safeParse(data);
  if (!parsed.success) return { error: bookingValidationError(parsed) };
  const validated = parsed.data;

  // Rate limit: 10 booking creations per patron per 10 minutes
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0] ?? session.sub;
  const { allowed: rlAllowed } = await rateLimit(`booking_create:${session.sub}:${ip}`, 10, 600);
  if (!rlAllowed) return { error: "Too many booking requests. Please wait a few minutes." };

  // Require email verification before allowing bookings
  const patron = await prisma.user.findUnique({
    where: { id: session.sub },
    select: { isVerified: true },
  });
  if (!patron?.isVerified) {
    return { error: "Please verify your email address before making a booking." };
  }

  // Mondays are office off-days — no bookings allowed
  if (validated.startTime.getDay() === 1) {
    return { error: "Bookings cannot be made on Mondays. The office is closed on Mondays." };
  }

  const wantsCeremony = isCeremonyCategory(validated.category);
  if (violatesLeadTime(validated.startTime, wantsCeremony ? MAX_CEREMONY_BOOKING_ADVANCE_HOURS : LEAD_TIME_HOURS)) {
    return { error: wantsCeremony ? MAX_CEREMONY_BOOKING_ADVANCE_ERROR : MAX_BOOKING_ADVANCE_ERROR };
  }

  const facility = await prisma.facility.findFirst({
    where: { id: validated.facilityId, isActive: true },
  });
  if (!facility) return { error: "The selected venue is no longer available. Please choose another venue." };

  const corporateError = corporateBookingError(validated, facility);
  if (corporateError) return { error: corporateError };

  const missingTerms = getMissingFacilityTerms(facility, validated.acceptedTerms ?? []);
  if (missingTerms.includes("BOOKING_TERMS")) {
    return { error: "You must agree to Booking Terms and Conditions before creating this booking." };
  }
  if (missingTerms.includes("ITEM_BOOKING_TERMS")) {
    return { error: "You must agree to Item Booking Terms before creating this booking." };
  }

  // Hard-lock: emergency maintenance (no scheduled window)
  if (facility.underMaintenance) {
    return { error: "This facility is currently under emergency maintenance and cannot be booked." };
  }

  // Scheduled maintenance: only blocked for the specific date window
  const maintConflict = await getFacilityMaintenanceConflict(
    validated.facilityId,
    validated.startTime,
    validated.endTime,
  );
  if (maintConflict) {
    const fmt = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
    return {
      error: `This facility is scheduled for maintenance from ${fmt(maintConflict.scheduledStart!)} to ${fmt(maintConflict.scheduledEnd!)}. Please choose dates outside this window.`,
    };
  }

  // Ceremony-day exclusivity: WEDDING/NAMING categories only on designated ceremony
  // days; every other category is never allowed on a ceremony day.
  const dayIsCeremonyDay = await isCeremonyDay(prisma, validated.startTime);
  if (wantsCeremony && !dayIsCeremonyDay) {
    return { error: "Wedding and baby naming ceremony bookings can only be made on designated ceremony days." };
  }
  if (!wantsCeremony && dayIsCeremonyDay) {
    return { error: "This date is reserved for ceremony bookings. Please choose a different date." };
  }

  type TxResult =
    | { booking: Awaited<ReturnType<typeof prisma.booking.create>> & { facility: { name: string } | null; patron: { name: string; phone: string | null; email: string } | null } }
    | { error: string };

  const txResult: TxResult = await prisma.$transaction(async (tx): Promise<TxResult> => {
    await acquireFacilityLock(tx, validated.facilityId);

    // Ceremony code validation + flat pricing (mirrors guest flow)
    let ceremonyPrice: number | null = null;
    if (validated.ceremonyCodeId) {
      const codeRecord = await tx.ceremonyBookingCode.findFirst({
        where: { id: validated.ceremonyCodeId, status: "ACTIVE" },
      });
      if (!codeRecord || (codeRecord.expiresAt && codeRecord.expiresAt < new Date())) {
        return { error: "Invalid or expired ceremony code." };
      }
      if (codeRecord.ceremonyType !== validated.category.toUpperCase()) {
        return { error: "This donation code is for a different ceremony type." };
      }
      if (codeRecord.facilityId && codeRecord.facilityId !== validated.facilityId) {
        return { error: "This donation code was issued for a different venue." };
      }
      if (codeRecord.amountPaid != null) {
        ceremonyPrice = Number(codeRecord.amountPaid);
      } else {
        const config = await tx.ceremonyVenueConfig.findUnique({
          where: { facilityId_type: { facilityId: validated.facilityId, type: codeRecord.ceremonyType } },
        });
        if (!config) return { error: "No ceremony configuration found for this venue." };
        ceremonyPrice = Number(config.price);
      }
    }

    const amountResult = await computeConfiguredBookingAmount(
      tx,
      validated.facilityId,
      validated.category,
      validated.startTime,
      validated.endTime,
      validated.useAirConditioner,
    );
    if (!ceremonyPrice && "error" in amountResult) return { error: amountResult.error! };

    const amountData = {
      totalAmount: ("totalAmount" in amountResult ? amountResult.totalAmount : 0) as number,
      unitPrice: ("unitPrice" in amountResult ? amountResult.unitPrice : 0) as number,
      pricingSource: ("pricingSource" in amountResult ? amountResult.pricingSource : "CEREMONY_CONFIG") as string,
    };

    const slot = await findApplicableTimeSlot(tx, validated.facilityId, validated.category, validated.startTime, validated.endTime);
    const maxAllowed = slot?.maxBookings ?? 1;
    const overlapCount = await countOverlappingBookings(tx, validated.facilityId, validated.startTime, validated.endTime);
    if (overlapCount >= maxAllowed) {
      return { error: overlapCount >= 1 ? "This time slot is fully booked." : "Facility already has a booking for that time slot." };
    }

    const booking = await tx.booking.create({
      data: {
        facilityId:   validated.facilityId,
        patronId:     session.sub,
        category:     validated.category,
        title:        validated.title,
        description:  validated.description,
        startTime:    validated.startTime,
        endTime:      validated.endTime,
        acRequested:  needsAc(validated.category, validated.useAirConditioner),
        notes:        [validated.notes, `Contact email: ${validated.contactEmail}`].filter(Boolean).join("\n") || null,
        totalAmount:  ceremonyPrice ?? amountData.totalAmount,
        resolvedUnitPrice: ceremonyPrice ?? amountData.unitPrice,
        resolvedPricingSource: ceremonyPrice != null ? "CEREMONY_CONFIG" : amountData.pricingSource,
        ceremonyDetails: validated.ceremonyDetails ?? undefined,
        corporateDetails: validated.corporateDetails ?? undefined,
        // A validated ceremony code means payment is already confirmed — no separate approval needed.
        status:       validated.ceremonyCodeId ? "APPROVED" : "PENDING",
      },
      include: { facility: true, patron: true },
    });

    // Atomically consume the ceremony code
    if (validated.ceremonyCodeId) {
      await tx.ceremonyBookingCode.update({
        where: { id: validated.ceremonyCodeId },
        data: { status: "USED", usedAt: new Date(), bookingId: booking.id },
      });
    }

    return { booking };
  });

  if ("error" in txResult) return { error: txResult.error };
  const { booking } = txResult;

  // A validated ceremony code means payment is already confirmed, so the booking is
  // auto-approved — send the "confirmed" notice instead of a pending-approval one.
  if (booking.status === "APPROVED") {
    await Promise.allSettled([
      ...(booking.patron?.phone ? [notifyBookingApproved({
        phone:        booking.patron.phone,
        bookingTitle: booking.title,
        startTime:    booking.startTime,
      })] : []),
      ...(booking.patron?.email ? [sendBookingApprovedEmail({
        to:           booking.patron.email,
        name:         booking.patron.name,
        bookingTitle: booking.title,
        facilityName: booking.facility?.name ?? "N/A",
        startTime:    booking.startTime,
        totalAmount:  Number(booking.totalAmount),
        ac:  acArrangement(booking),
      })] : []),
      sendPushToPatron(session.sub, {
        title: "Booking Confirmed",
        body:  `Your booking "${booking.title}" has been confirmed.`,
        url:   "/patron/bookings",
        tag:   `booking-created-${booking.id}`,
      }),
    ]);
  } else {
    await Promise.allSettled([
      ...(booking.patron?.phone ? [notifyBookingConfirmation({
        phone:        booking.patron.phone,
        bookingTitle: booking.title,
        startTime:    booking.startTime,
        facilityName: booking.facility?.name ?? "N/A",
      })] : []),
      ...(booking.patron?.email ? [sendBookingConfirmationEmail({
        to:           booking.patron.email,
        name:         booking.patron.name,
        bookingTitle: booking.title,
        facilityName: booking.facility?.name ?? "N/A",
        startTime:    booking.startTime,
        endTime:      booking.endTime,
        totalAmount:  Number(booking.totalAmount),
        ac:  acArrangement(booking),
      })] : []),
      sendPushToPatron(session.sub, {
        title: "Booking Request Submitted",
        body:  `Your booking "${booking.title}" has been submitted and is pending approval.`,
        url:   "/patron/bookings",
        tag:   `booking-created-${booking.id}`,
      }),
      (async () => {
        const fms = await staffPhonesWithPermission("bookings:approve");
        await Promise.allSettled(
          fms.filter(fm => fm.phone).map(fm => notifyFMBookingPending({
            phone:        fm.phone!,
            bookedBy:     bookerWithOrganisation(booking.patron?.name ?? "Patron", validated.corporateDetails),
            bookingTitle: booking.title,
            facilityName: booking.facility?.name ?? "N/A",
            startTime:    booking.startTime,
          }))
        );
      })(),
      sendPushToAllStaff({
        title: "New Booking Pending Approval",
        body:  `${bookerWithOrganisation(booking.patron?.name ?? "Patron", validated.corporateDetails)} submitted "${booking.title}". Pending your approval.`,
        url:   `/bookings/${booking.id}`,
        tag:   `booking-pending-${booking.id}`,
      }),
    ]);
  }

  auditLog({ userId: session.sub, action: "CREATE_PATRON_BOOKING", entity: "Booking", entityId: booking.id });
  revalidatePath("/bookings");
  return { success: true, booking };
}

const GuestBookingSchema = z.object({
  facilityId: z.string().min(1, "Facility is required"),
  category: z.string().min(1, "Category is required"),
  title: z.string().min(2).max(200),
  description: z.string().optional(),
  startTime: z.coerce.date(),
  endTime: z.coerce.date(),
  useAirConditioner: z.boolean().optional().default(false),
  notes: z.string().optional(),
  guestName: z.string().min(2).max(120),
  guestEmail: z.string().min(1, "Email is required").email("Enter a valid email"),
  guestPhone: z.string().min(9, "Phone number is required"),
  acceptedTerms: z.array(z.enum(["BOOKING_TERMS", "ITEM_BOOKING_TERMS"]))
    .optional()
    .default([]),
  ceremonyDetails: CeremonyDetailsSchema.optional(),
  corporateDetails: CorporateDetailsSchema.optional(),
  ceremonyCodeId: z.string().optional(),
}).refine((d) => d.endTime > d.startTime, {
  message: "End time must be after start time",
  path: ["endTime"]});

export async function createGuestBooking(data: z.infer<typeof GuestBookingSchema>) {
  const parsed = GuestBookingSchema.safeParse(data);
  if (!parsed.success) return { error: bookingValidationError(parsed) };
  const validated = parsed.data;

  // Rate limit: 5 guest bookings per IP per 10 minutes
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0] ?? "unknown";
  const { allowed: rlAllowed } = await rateLimit(`guest_booking:${ip}`, 5, 600);
  if (!rlAllowed) return { error: "Too many booking requests. Please wait a few minutes." };

  // Mondays are office off-days — no bookings allowed
  if (validated.startTime.getDay() === 1) {
    return { error: "Bookings cannot be made on Mondays. The office is closed on Mondays." };
  }

  const wantsCeremony = isCeremonyCategory(validated.category);
  if (violatesLeadTime(validated.startTime, wantsCeremony ? MAX_CEREMONY_BOOKING_ADVANCE_HOURS : LEAD_TIME_HOURS)) {
    return { error: wantsCeremony ? MAX_CEREMONY_BOOKING_ADVANCE_ERROR : MAX_BOOKING_ADVANCE_ERROR };
  }

  const facility = await prisma.facility.findFirst({
    where: { id: validated.facilityId, isActive: true }});
  if (!facility) return { error: "The selected venue is no longer available. Please choose another venue." };

  const corporateError = corporateBookingError(validated, facility);
  if (corporateError) return { error: corporateError };

  const missingTerms = getMissingFacilityTerms(facility, validated.acceptedTerms ?? []);
  if (missingTerms.includes("BOOKING_TERMS")) {
    return { error: "You must agree to Booking Terms and Conditions before creating this booking." };
  }
  if (missingTerms.includes("ITEM_BOOKING_TERMS")) {
    return { error: "You must agree to Item Booking Terms before creating this booking." };
  }

  if (facility.underMaintenance) {
    return { error: "Facility is under maintenance and cannot be booked." };
  }

  const maintConflict = await getFacilityMaintenanceConflict(
    validated.facilityId,
    validated.startTime,
    validated.endTime,
  );
  if (maintConflict) {
    const fmt = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
    return {
      error: `This facility is scheduled for maintenance from ${fmt(maintConflict.scheduledStart!)} to ${fmt(maintConflict.scheduledEnd!)}. Please choose dates outside this window.`,
    };
  }

  // Ceremony-day exclusivity: WEDDING/NAMING categories only on designated ceremony
  // days; every other category is never allowed on a ceremony day.
  const dayIsCeremonyDay = await isCeremonyDay(prisma, validated.startTime);
  if (wantsCeremony && !dayIsCeremonyDay) {
    return { error: "Wedding and baby naming ceremony bookings can only be made on designated ceremony days." };
  }
  if (!wantsCeremony && dayIsCeremonyDay) {
    return { error: "This date is reserved for ceremony bookings. Please choose a different date." };
  }

  // Find or create a Patron for the guest so booking is payable
  const normalizedGuestEmail = validated.guestEmail.trim().toLowerCase();
  let patron = await prisma.user.findFirst({ where: { email: { equals: normalizedGuestEmail, mode: "insensitive" } } });
  if (!patron) {
    const cryptoModule = await import("crypto");
    const tempHash = cryptoModule.randomBytes(32).toString("hex");
    patron = await prisma.user.create({
      data: {
        email: normalizedGuestEmail,
        name:  validated.guestName,
        phone: validated.guestPhone,
        passwordHash: tempHash,
        role: "PATRON",
        isPatron: true,
        isVerified: false,
      },
    });
  } else if (!patron.isPatron) {
    patron = await prisma.user.update({ where: { id: patron.id }, data: { isPatron: true } });
  }

  const guestMeta = `Guest: ${validated.guestName} | ${validated.guestEmail}${validated.guestPhone ? ` | ${validated.guestPhone}` : ""}`;

  type TxResult =
    | { booking: Awaited<ReturnType<typeof prisma.booking.create>> & { facility: { name: string } | null } }
    | { error: string };

  const txResult: TxResult = await prisma.$transaction(async (tx): Promise<TxResult> => {
    await acquireFacilityLock(tx, validated.facilityId);

    // Ceremony code validation + flat pricing
    let ceremonyPrice: number | null = null;
    if (validated.ceremonyCodeId) {
      const codeRecord = await tx.ceremonyBookingCode.findFirst({
        where: { id: validated.ceremonyCodeId, status: "ACTIVE" },
      });
      if (!codeRecord || (codeRecord.expiresAt && codeRecord.expiresAt < new Date())) {
        return { error: "Invalid or expired ceremony code." };
      }
      if (codeRecord.ceremonyType !== validated.category.toUpperCase()) {
        return { error: "This donation code is for a different ceremony type." };
      }
      if (codeRecord.facilityId && codeRecord.facilityId !== validated.facilityId) {
        return { error: "This donation code was issued for a different venue." };
      }
      if (codeRecord.amountPaid != null) {
        ceremonyPrice = Number(codeRecord.amountPaid);
      } else {
        const config = await tx.ceremonyVenueConfig.findUnique({
          where: { facilityId_type: { facilityId: validated.facilityId, type: codeRecord.ceremonyType } },
        });
        if (!config) return { error: "No ceremony configuration found for this venue." };
        ceremonyPrice = Number(config.price);
      }
    }

    const amountResult = await computeConfiguredBookingAmount(
      tx,
      validated.facilityId,
      validated.category,
      validated.startTime,
      validated.endTime,
      validated.useAirConditioner,
    );
    if (!ceremonyPrice && "error" in amountResult) return { error: amountResult.error! };

    const amountData = {
      totalAmount: ("totalAmount" in amountResult ? amountResult.totalAmount : 0) as number,
      unitPrice: ("unitPrice" in amountResult ? amountResult.unitPrice : 0) as number,
      pricingSource: ("pricingSource" in amountResult ? amountResult.pricingSource : "CEREMONY_CONFIG") as string,
    };

    const slot = await findApplicableTimeSlot(tx, validated.facilityId, validated.category, validated.startTime, validated.endTime);
    const maxAllowed = slot?.maxBookings ?? 1;
    const overlapCount = await countOverlappingBookings(tx, validated.facilityId, validated.startTime, validated.endTime);
    if (overlapCount >= maxAllowed) {
      return { error: overlapCount >= 1 ? "This time slot is fully booked." : "Facility already has a booking for that time slot." };
    }

    const booking = await tx.booking.create({
      data: {
        facilityId:   validated.facilityId,
        patronId:     patron!.id,
        category:     validated.category,
        title:        validated.title,
        description:  validated.description,
        startTime:    validated.startTime,
        endTime:      validated.endTime,
        acRequested:  needsAc(validated.category, validated.useAirConditioner),
        notes:        [validated.notes, guestMeta].filter(Boolean).join("\n") || null,
        totalAmount:  ceremonyPrice ?? amountData.totalAmount,
        resolvedUnitPrice: ceremonyPrice ?? amountData.unitPrice,
        resolvedPricingSource: ceremonyPrice != null ? "CEREMONY_CONFIG" : amountData.pricingSource,
        ceremonyDetails: validated.ceremonyDetails ?? undefined,
        corporateDetails: validated.corporateDetails ?? undefined,
        // A validated ceremony code means payment is already confirmed — no separate approval needed.
        status: validated.ceremonyCodeId ? "APPROVED" : "PENDING",
      },
      include: { facility: true },
    });

    // Atomically consume the ceremony code
    if (validated.ceremonyCodeId) {
      await tx.ceremonyBookingCode.update({
        where: { id: validated.ceremonyCodeId },
        data: { status: "USED", usedAt: new Date(), bookingId: booking.id },
      });
    }

    return { booking };
  });

  if ("error" in txResult) return { error: txResult.error };
  const { booking } = txResult;
  const claimUrl = `${process.env.NEXT_PUBLIC_APP_URL}/patron/register`;

  // A validated ceremony code means payment is already confirmed, so the booking is
  // auto-approved — send the "confirmed" notice instead of a pending-approval one.
  if (booking.status === "APPROVED") {
    await Promise.allSettled([
      notifyBookingApproved({
        phone:        validated.guestPhone,
        bookingTitle: booking.title,
        startTime:    booking.startTime,
      }),
      sendBookingApprovedEmail({
        to:           validated.guestEmail,
        name:         validated.guestName,
        bookingTitle: booking.title,
        facilityName: booking.facility?.name ?? "N/A",
        startTime:    booking.startTime,
        totalAmount:  Number(booking.totalAmount),
        ac:  acArrangement(booking),
      }),
      sendPushToPatron(patron.id, {
        title: "Booking Confirmed",
        body:  `Your booking "${booking.title}" has been confirmed.`,
        url:   "/patron/bookings",
        tag:   `booking-created-${booking.id}`,
      }),
    ]);
  } else {
    await Promise.allSettled([
      notifyBookingConfirmation({
        phone:           validated.guestPhone,
        bookingTitle:    booking.title,
        startTime:       booking.startTime,
        facilityName:    booking.facility?.name ?? "N/A",
        accountClaimUrl: claimUrl,
      }),
      sendBookingConfirmationEmail({
        to:              validated.guestEmail,
        name:            validated.guestName,
        bookingTitle:    booking.title,
        facilityName:    booking.facility?.name ?? "N/A",
        startTime:       booking.startTime,
        endTime:         booking.endTime,
        totalAmount:     Number(booking.totalAmount),
        accountClaimUrl: claimUrl,
        ac:     acArrangement(booking),
      }),
      sendPushToPatron(patron.id, {
        title: "Booking Request Submitted",
        body:  `Your booking "${booking.title}" has been submitted and is pending approval.`,
        url:   "/patron/bookings",
        tag:   `booking-created-${booking.id}`,
      }),
      (async () => {
        const fms = await staffPhonesWithPermission("bookings:approve");
        await Promise.allSettled(
          fms.filter(fm => fm.phone).map(fm => notifyFMBookingPending({
            phone:        fm.phone!,
            bookedBy:     bookerWithOrganisation(validated.guestName, validated.corporateDetails),
            bookingTitle: booking.title,
            facilityName: booking.facility?.name ?? "N/A",
            startTime:    booking.startTime,
          }))
        );
      })(),
      sendPushToAllStaff({
        title: "New Guest Booking Pending Approval",
        body:  `${bookerWithOrganisation(validated.guestName, validated.corporateDetails)} submitted "${booking.title}". Pending your approval.`,
        url:   `/bookings/${booking.id}`,
        tag:   `booking-pending-${booking.id}`,
      }),
    ]);
  }

  auditLog({
    action: "CREATE_GUEST_BOOKING",
    entity: "Booking",
    entityId: booking.id,
    after: { guestName: validated.guestName, guestEmail: validated.guestEmail }});

  revalidatePath("/guest/book");
  return { success: true, booking };
}

// ── Approve / Reject ──────────────────────────────────────────────────────────

export async function approveBooking(bookingId: string, waiveBilling = false) {
  const session = await requirePerm("bookings:approve");

  // Guard against double-submit/race conditions overwriting the approver
  // record — only a currently-PENDING booking can be approved.
  const { count } = await prisma.booking.updateMany({
    where: { id: bookingId, status: "PENDING" },
    data: {
      status: "APPROVED",
      approvedById: session.sub,
      approvedAt: new Date(),
      ...(waiveBilling ? { isBillingWaived: true, totalAmount: 0 } : {}),
    },
  });
  if (count === 0) return { error: "This booking is no longer pending approval." };

  const booking = await prisma.booking.findUniqueOrThrow({
    where: { id: bookingId },
    include: { patron: true, user: true, facility: true },
  });

  const contact = booking.patron ?? booking.user;

  await Promise.allSettled([
    ...(contact?.phone ? [notifyBookingApproved({
      phone:        contact.phone,
      bookingTitle: booking.title,
      startTime:    booking.startTime,
    })] : []),
    ...(contact?.email ? [sendBookingApprovedEmail({
      to:           contact.email,
      name:         contact.name,
      bookingTitle: booking.title,
      facilityName: booking.facility?.name ?? "N/A",
      startTime:    booking.startTime,
      totalAmount:  Number(booking.totalAmount),
      ac:  acArrangement(booking),
    })] : []),
    booking.patronId
      ? sendPushToPatron(booking.patronId, {
          title: "Booking Approved ✓",
          body:  `Your booking "${booking.title}" has been approved.`,
          url:   "/patron/bookings",
          tag:   `booking-approved-${bookingId}`,
        })
      : booking.userId
      ? sendPushToUser(booking.userId, {
          title: "Booking Approved ✓",
          body:  `Your booking "${booking.title}" has been approved.`,
          url:   `/bookings/${bookingId}`,
          tag:   `booking-approved-${bookingId}`,
        })
      : Promise.resolve(),
  ]);

  auditLog({ userId: session.sub, action: "APPROVE_BOOKING", entity: "Booking", entityId: bookingId });
  revalidatePath("/bookings");
  revalidatePath(`/bookings/${bookingId}`);
  revalidatePath("/guest/book");
  return { success: true, booking };
}

export async function rejectBooking(bookingId: string, reason: string) {
  const session = await requirePerm("bookings:approve");

  // Guard against double-submit/race conditions — only a currently-PENDING
  // booking can be rejected.
  const { count } = await prisma.booking.updateMany({
    where: { id: bookingId, status: "PENDING" },
    data: { status: "REJECTED", rejectionReason: reason },
  });
  if (count === 0) return { error: "This booking is no longer pending approval." };

  const booking = await prisma.booking.findUniqueOrThrow({
    where: { id: bookingId },
    include: { patron: true, user: true },
  });

  const contact = booking.patron ?? booking.user;

  await Promise.allSettled([
    ...(contact?.phone ? [notifyBookingRejected({
      phone:        contact.phone,
      bookingTitle: booking.title,
      reason,
    })] : []),
    ...(contact?.email ? [sendBookingRejectedEmail({
      to:           contact.email,
      name:         contact.name,
      bookingTitle: booking.title,
      reason,
    })] : []),
    booking.patronId
      ? sendPushToPatron(booking.patronId, {
          title: "Booking Rejected",
          body:  `Your booking "${booking.title}" was not approved. Reason: ${reason}`,
          url:   "/patron/bookings",
          tag:   `booking-rejected-${bookingId}`,
        })
      : booking.userId
      ? sendPushToUser(booking.userId, {
          title: "Booking Rejected",
          body:  `Your booking "${booking.title}" was not approved. Reason: ${reason}`,
          url:   `/bookings/${bookingId}`,
          tag:   `booking-rejected-${bookingId}`,
        })
      : Promise.resolve(),
  ]);

  auditLog({ userId: session.sub, action: "REJECT_BOOKING", entity: "Booking", entityId: bookingId, after: { reason } });
  revalidatePath("/bookings");
  revalidatePath(`/bookings/${bookingId}`);
  revalidatePath("/guest/book");
  return { success: true, booking };
}

export async function cancelBooking(bookingId: string) {
  const session = await getSession();
  if (!session) return { error: "Unauthorized" };

  const isPatron = session.role === "PATRON";
  let isStaff = false;

  if (session.role === "SUPER_ADMIN") {
    isStaff = true;
  } else if (!isPatron) {
    const ctx = await getStaffAuthContext(session.sub);
    isStaff = ctx ? ctxHasPermission(ctx, "bookings:cancel") : false;
    if (!isStaff) return { error: "Unauthorized" };
  }

  const booking = await prisma.booking.findFirstOrThrow({
    where: { id: bookingId, deletedAt: null },
    include: { patron: true, user: true },
  });

  // A booking's patronId may be linked purely for notification routing (staff
  // booked it on the patron's behalf, per the contact email) — self-service
  // cancellation is only allowed for bookings the patron actually created.
  if (isPatron && (booking.patronId !== session.sub || booking.userId)) return { error: "Unauthorized" };
  if (booking.status === "COMPLETED") return { error: "Cannot cancel a completed booking." };

  await prisma.booking.update({
    where: { id: bookingId },
    data: { status: "CANCELLED" },
  });

  if (isStaff) {
    const contact = booking.patron ?? booking.user;
    await Promise.allSettled([
      ...(contact?.phone ? [notifyBookingCancelled({
        phone:            contact.phone,
        bookingTitle:     booking.title,
        cancelledByStaff: true,
      })] : []),
      ...(contact?.email ? [sendBookingCancelledEmail({
        to:               contact.email,
        name:             contact.name,
        bookingTitle:     booking.title,
        cancelledByStaff: true,
      })] : []),
      booking.patronId
        ? sendPushToPatron(booking.patronId, {
            title: "Booking Cancelled",
            body:  `Your booking "${booking.title}" has been cancelled by the facility team.`,
            url:   "/patron/bookings",
            tag:   `booking-cancelled-${bookingId}`,
          })
        : booking.userId
        ? sendPushToUser(booking.userId, {
            title: "Booking Cancelled",
            body:  `Your booking "${booking.title}" has been cancelled.`,
            url:   `/bookings/${bookingId}`,
            tag:   `booking-cancelled-${bookingId}`,
          })
        : Promise.resolve(),
    ]);
  } else if (isPatron && booking.patronId) {
    const contact = booking.patron;
    await Promise.allSettled([
      ...(contact?.phone ? [notifyBookingCancelled({
        phone:            contact.phone,
        bookingTitle:     booking.title,
        cancelledByStaff: false,
      })] : []),
      ...(contact?.email ? [sendBookingCancelledEmail({
        to:               contact.email,
        name:             contact.name,
        bookingTitle:     booking.title,
        cancelledByStaff: false,
      })] : []),
      sendPushToPatron(booking.patronId, {
        title: "Booking Cancelled",
        body:  `Your booking "${booking.title}" has been cancelled as requested.`,
        url:   "/patron/bookings",
        tag:   `booking-cancelled-${bookingId}`,
      }),
    ]);
  }

  auditLog({ userId: session.sub, action: "CANCEL_BOOKING", entity: "Booking", entityId: bookingId });
  revalidatePath("/bookings");
  return { success: true };
}

export async function completeBooking(bookingId: string) {
  const session = await requirePerm("bookings:approve");

  const booking = await prisma.booking.findFirstOrThrow({
    where: { id: bookingId, deletedAt: null },
    include: { patron: true, user: true, facility: true },
  });
  if (booking.status !== "APPROVED") return { error: "Only approved bookings can be marked as completed." };

  await prisma.booking.update({
    where: { id: bookingId },
    data: { status: "COMPLETED" },
  });

  const contact = booking.patron ?? booking.user;

  await Promise.allSettled([
    ...(contact?.phone ? [notifyBookingCompleted({
      phone:        contact.phone,
      bookingTitle: booking.title,
      startTime:    booking.startTime,
    })] : []),
    ...(contact?.email ? [sendBookingCompletedEmail({
      to:           contact.email,
      name:         contact.name,
      bookingTitle: booking.title,
      facilityName: booking.facility?.name ?? "N/A",
      startTime:    booking.startTime,
      endTime:      booking.endTime,
    })] : []),
    booking.patronId
      ? sendPushToPatron(booking.patronId, {
          title: "Booking Completed",
          body:  `Your booking "${booking.title}" has been marked as completed. Thank you!`,
          url:   "/patron/bookings",
          tag:   `booking-completed-${bookingId}`,
        })
      : booking.userId
      ? sendPushToUser(booking.userId, {
          title: "Booking Completed",
          body:  `Your booking "${booking.title}" has been marked as completed.`,
          url:   `/bookings/${bookingId}`,
          tag:   `booking-completed-${bookingId}`,
        })
      : Promise.resolve(),
  ]);

  auditLog({ userId: session.sub, action: "COMPLETE_BOOKING", entity: "Booking", entityId: bookingId });
  revalidatePath("/bookings");
  return { success: true };
}

// ── Manager Update ────────────────────────────────────────────────────────────

const ManagerBookingUpdateSchema = BookingBaseSchema;

export async function updateBookingByManager(bookingId: string, data: z.input<typeof ManagerBookingUpdateSchema>) {
  const session = await requirePerm("bookings:approve");
  const validated = ManagerBookingUpdateSchema.parse(data);

  const existing = await prisma.booking.findFirstOrThrow({ where: { id: bookingId, deletedAt: null } });

  if (existing.status === "COMPLETED") {
    return { error: "Completed bookings cannot be edited." };
  }

  // Only SUPER_ADMIN can edit bookings that are no longer PENDING
  if (existing.status !== "PENDING" && session.role !== "SUPER_ADMIN") {
    return { error: "Only Super Admins can edit bookings after approval." };
  }

  // A corporate booking carries its organisation's details and prices, so it cannot
  // turn into another kind of booking, nor another kind into it.
  if (isCorporateCategory(existing.category) !== isCorporateCategory(validated.category)) {
    return { error: "A booking cannot be switched to or from Corporate. Cancel it and create a new one." };
  }

  const facility = await prisma.facility.findFirstOrThrow({
    where: { id: validated.facilityId, isActive: true },
  });

  // The booker agreed to this venue's terms when they booked: ask again only for another venue.
  const missingTerms =
    facility.id === existing.facilityId ? [] : getMissingFacilityTerms(facility, validated.acceptedTerms ?? []);
  if (missingTerms.includes("BOOKING_TERMS")) {
    return { error: "You must agree to Booking Terms and Conditions before updating this booking." };
  }
  if (missingTerms.includes("ITEM_BOOKING_TERMS")) {
    return { error: "You must agree to Item Booking Terms before updating this booking." };
  }

  if (facility.underMaintenance) {
    return { error: "This facility is currently under emergency maintenance and cannot be booked." };
  }

  const maintConflict = await getFacilityMaintenanceConflict(
    validated.facilityId,
    validated.startTime,
    validated.endTime,
  );
  if (maintConflict) {
    const fmt = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
    return {
      error: `This facility is scheduled for maintenance from ${fmt(maintConflict.scheduledStart!)} to ${fmt(maintConflict.scheduledEnd!)}. Please choose dates outside this window.`,
    };
  }

  // Ceremony-day exclusivity: WEDDING/NAMING categories only on designated ceremony
  // days; every other category is never allowed on a ceremony day.
  const wantsCeremony = isCeremonyCategory(validated.category);
  const dayIsCeremonyDay = await isCeremonyDay(prisma, validated.startTime);
  if (wantsCeremony && !dayIsCeremonyDay) {
    return { error: "Wedding and baby naming ceremony bookings can only be made on designated ceremony days." };
  }
  if (!wantsCeremony && dayIsCeremonyDay) {
    return { error: "This date is reserved for ceremony bookings. Please choose a different date." };
  }

  // Wrap conflict check + price computation + update in a transaction with advisory lock
  type TxResult =
    | { booking: Awaited<ReturnType<typeof prisma.booking.update>> & { facility: { name: string } | null } }
    | { error: string };

  const txResult: TxResult = await prisma.$transaction(async (tx): Promise<TxResult> => {
    await acquireFacilityLock(tx, validated.facilityId);

    // Check capacity respecting maxBookings
    const slot = await findApplicableTimeSlot(tx, validated.facilityId, validated.category, validated.startTime, validated.endTime);
    const maxAllowed = slot?.maxBookings ?? 1;
    const overlapCount = await countOverlappingBookings(tx, validated.facilityId, validated.startTime, validated.endTime, bookingId);
    if (overlapCount >= maxAllowed) {
      return { error: "Facility already has a booking for that time slot." };
    }

    let totalAmount: number;
    let unitPrice: number;
    let pricingSource: string;

    if (wantsCeremony) {
      // Ceremony booking: flat-rate pricing from CeremonyVenueConfig, mirrors the creation paths.
      const ctype = validated.category.toUpperCase() as "WEDDING" | "NAMING";
      const cfg = await tx.ceremonyVenueConfig.findUnique({
        where: { facilityId_type: { facilityId: validated.facilityId, type: ctype } },
      });
      totalAmount   = cfg ? Number(cfg.price) : 0;
      unitPrice     = totalAmount;
      pricingSource = "CEREMONY_CONFIG";
    } else {
      // Recompute price inside the lock
      const amountResult = await computeConfiguredBookingAmount(
        tx,
        validated.facilityId,
        validated.category,
        validated.startTime,
        validated.endTime,
        validated.useAirConditioner,
      );
      if ("error" in amountResult) return { error: amountResult.error! };
      totalAmount   = amountResult.totalAmount;
      unitPrice     = amountResult.unitPrice;
      pricingSource = amountResult.pricingSource;
    }

    const booking = await tx.booking.update({
      where: { id: bookingId },
      data: {
        facilityId:   validated.facilityId,
        category:     validated.category,
        title:        validated.title,
        description:  validated.description,
        startTime:    validated.startTime,
        endTime:      validated.endTime,
        acRequested:  needsAc(validated.category, validated.useAirConditioner),
        notes:        validated.notes ?? null,
        totalAmount,
        resolvedUnitPrice: unitPrice,
        resolvedPricingSource: pricingSource,
        updatedAt:    new Date(),
        // Editing an already-approved booking's terms (facility/time/price) is a
        // Super Admin-only action — re-attribute the approval to them so the
        // "Approved by" record reflects who's actually accountable for the
        // terms as they now stand, rather than crediting the original approver
        // for changes they never saw.
        ...(existing.status === "APPROVED" ? { approvedById: session.sub, approvedAt: new Date() } : {}),
      },
      include: {
        facility: { select: { name: true } },
      },
    });
    return { booking };
  });

  if ("error" in txResult) return { error: txResult.error };
  const { booking } = txResult;

  auditLog({ userId: session.sub, action: "UPDATE_BOOKING", entity: "Booking", entityId: bookingId, before: existing, after: booking });
  revalidatePath("/bookings");
  revalidatePath(`/bookings/${bookingId}`);
  return { success: true, booking };
}

/**
 * Permanently removes a booking and its dependent records from the database.
 * Restricted to Super Admin — this is a hard delete, not a status change, and
 * cannot be undone. Financial records (Income) and ceremony codes are kept
 * but detached from the deleted booking rather than deleted themselves.
 */
export async function deleteBooking(bookingId: string) {
  const session = await getSession();
  if (!session) return { error: "Unauthorized" };
  if (session.role !== "SUPER_ADMIN") return { error: "Only Super Admins can delete bookings." };

  const existing = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { lineItems: true, checkIn: true, income: true, ceremonyCode: true },
  });
  if (!existing) return { error: "Booking not found." };

  await prisma.$transaction([
    prisma.income.updateMany({ where: { bookingId }, data: { bookingId: null } }),
    prisma.ceremonyBookingCode.updateMany({ where: { bookingId }, data: { bookingId: null } }),
    prisma.booking.delete({ where: { id: bookingId } }),
  ]);

  auditLog({ userId: session.sub, action: "DELETE_BOOKING", entity: "Booking", entityId: bookingId, before: existing });
  revalidatePath("/bookings");
  revalidatePath(`/bookings/${bookingId}`);
  return { success: true };
}

export async function getBookings(filters: {
  status?: string;
  facilityId?: string;
  from?: Date;
  to?: Date;
  page?: number;
} = {}) {
  const session  = await getSession();
  if (!session) return { bookings: [], total: 0 };  const page = filters.page ?? 1;
  const take = 20;

  const where: Record<string, unknown> = { deletedAt: null };
  if (filters.status)     where.status = filters.status;
  if (filters.facilityId) where.facilityId = filters.facilityId;
  // userId: null excludes staff-created bookings merely linked to this patron
  // for notifications — only self-made bookings show here (see createStaffBooking).
  if (session.role === "PATRON") { where.patronId = session.sub; where.userId = null; }

  if (filters.from || filters.to) {
    where.startTime = {
      ...(filters.from ? { gte: filters.from } : {}),
      ...(filters.to   ? { lte: filters.to }   : {})};
  }

  const [bookings, total] = await prisma.$transaction([
    prisma.booking.findMany({
      where,
      include: { facility: { select: { name: true } }, patron: { select: { name: true } }, user: { select: { name: true } } },
      orderBy: { startTime: "asc" },
      skip: (page - 1) * take,
      take}),
    prisma.booking.count({ where }),
  ]);

  return { bookings, total, page, pages: Math.ceil(total / take) };
}
