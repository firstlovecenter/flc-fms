"use server";

import { z } from "zod";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { requirePerm } from "@/lib/auth/guards";
import { auditLog } from "@/lib/audit";
import { rateLimit } from "@/lib/redis";
import { sendPushToStaffWithPermission } from "@/lib/notifications/push";
import { notifyStoreroomCode } from "@/lib/notifications/sms";
import {
  BOOKING_ITEMS_INCLUDE,
  bookingPhoneFilter,
  bookingSmsPhone,
  expectedItemsAt,
  handoverWindow,
  isTrustedPhotoUrl,
  newStoreroomQrToken,
  phoneSearchDigits,
  rollUpBookingItemStatus,
  signHandoverToken,
  verifyHandoverToken,
} from "@/lib/storeroom";

async function clientIp() {
  return (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
}

function revalidateStoreroomViews(bookingId?: string) {
  revalidatePath("/storerooms");
  if (bookingId) revalidatePath(`/bookings/${bookingId}`);
}

// ═════════════════════════════════════════════════════════════════════════════
// Public (QR) flow — no login. Identity = the phone number on the booking.
// ═════════════════════════════════════════════════════════════════════════════

export type PublicHandoverState =
  | "PICKUP_NOT_OPEN"   // too early to collect
  | "PICKUP_OPEN"       // can collect now
  | "PICKUP_MISSED"     // booking ended, never collected
  | "RETURN_OPEN"       // collected, can return now
  | "AWAITING_STAFF"    // returned, staff still to check
  | "DONE";             // returned and verified

export interface PublicStoreroomBooking {
  id: string;
  title: string;
  startTime: string;
  endTime: string;
  state: PublicHandoverState;
  pickupOpensAt: string;
  returnDueAt: string;
  items: { itemId: string; name: string; unit: string; quantity: number }[];
}

const LookupSchema = z.object({
  qrToken: z.string().min(8).max(64),
  phone: z.string().min(9).max(20),
});

export async function lookupStoreroomBookings(raw: z.infer<typeof LookupSchema>) {
  const parsed = LookupSchema.safeParse(raw);
  if (!parsed.success) return { error: "Enter the full phone number you booked with." };
  const { qrToken, phone } = parsed.data;

  const { allowed } = await rateLimit(`storeroom_lookup:${await clientIp()}`, 10, 300);
  if (!allowed) return { error: "Too many attempts. Please try again in a few minutes." };

  const searchDigits = phoneSearchDigits(phone);
  if (!searchDigits) return { error: "Enter the full phone number you booked with." };

  const storeroom = await prisma.storeroom.findUnique({ where: { qrToken } });
  if (!storeroom || !storeroom.isActive) return { error: "This storeroom QR code is no longer valid. Please contact the office." };

  const now = new Date();
  const itemHere: Prisma.BookingLineItemWhereInput = {
    OR: [
      { item: { storeroomId: storeroom.id } },
      { bundle: { components: { some: { item: { storeroomId: storeroom.id } } } } },
    ],
  };

  const bookings = await prisma.booking.findMany({
    where: {
      deletedAt: null,
      lineItems: { some: itemHere },
      AND: [
        bookingPhoneFilter(searchDigits),
        {
          OR: [
            {
              status: "APPROVED",
              // Upcoming within two weeks, or ended recently.
              startTime: { lte: new Date(now.getTime() + 14 * 86_400_000) },
              endTime: { gte: new Date(now.getTime() - 30 * 86_400_000) },
            },
            // Items still out must always be returnable, even if the booking
            // was since completed or cancelled by staff, or is long overdue.
            { itemStatus: "PICKED_UP" },
          ],
        },
      ],
    },
    include: {
      ...BOOKING_ITEMS_INCLUDE,
      handovers: { where: { storeroomId: storeroom.id }, select: { type: true, verifiedAt: true } },
    },
    orderBy: { startTime: "asc" },
    take: 20,
  });

  const results: PublicStoreroomBooking[] = [];
  for (const b of bookings) {
    const items = expectedItemsAt(b, storeroom.id);
    if (items.length === 0) continue;
    const win = handoverWindow(b, storeroom);
    const pickup = b.handovers.find((h) => h.type === "PICKUP");
    const ret = b.handovers.find((h) => h.type === "RETURN");
    // A booking that is no longer approved is only shown to return items already out.
    if (b.status !== "APPROVED" && (!pickup || ret)) continue;

    let state: PublicHandoverState;
    if (ret) state = ret.verifiedAt ? "DONE" : "AWAITING_STAFF";
    else if (pickup) state = "RETURN_OPEN";
    else if (now < win.pickupOpensAt) state = "PICKUP_NOT_OPEN";
    else if (now > win.pickupClosesAt) state = "PICKUP_MISSED";
    else state = "PICKUP_OPEN";

    // Don't clutter the list with long-finished or never-collected old bookings.
    if ((state === "DONE" || state === "PICKUP_MISSED") && b.endTime < new Date(now.getTime() - 86_400_000)) continue;

    results.push({
      id: b.id,
      title: b.title,
      startTime: b.startTime.toISOString(),
      endTime: b.endTime.toISOString(),
      state,
      pickupOpensAt: win.pickupOpensAt.toISOString(),
      returnDueAt: win.returnDueAt.toISOString(),
      items: items.map(({ itemId, name, unit, quantity }) => ({ itemId, name, unit, quantity })),
    });
  }

  if (results.length === 0) {
    return { error: "No bookings with items in this storeroom were found for that phone number." };
  }

  const token = await signHandoverToken({ storeroomId: storeroom.id, bookingIds: results.map((r) => r.id) });
  return { token, bookings: results };
}

const SubmitSchema = z.object({
  token: z.string().min(10),
  bookingId: z.string().min(1),
  type: z.enum(["PICKUP", "RETURN"]),
  name: z.string().trim().min(2, "Enter your full name").max(120),
  lines: z.array(z.object({
    itemId: z.string().min(1),
    quantity: z.number().int().min(0).max(10_000),
    condition: z.enum(["GOOD", "DAMAGED", "INCOMPLETE"]),
  })).min(1),
  photos: z.array(z.string().url()).max(6).default([]),
  remarks: z.string().trim().max(1000).optional(),
  confirmed: z.literal(true, { errorMap: () => ({ message: "Please tick the confirmation box." }) }),
});

export async function submitStoreroomHandover(raw: z.input<typeof SubmitSchema>) {
  const parsed = SubmitSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.errors[0].message };
  const data = parsed.data;

  const { allowed } = await rateLimit(`storeroom_submit:${await clientIp()}`, 10, 300);
  if (!allowed) return { error: "Too many attempts. Please try again in a few minutes." };

  const claims = await verifyHandoverToken(data.token);
  if (!claims) return { error: "Your session has expired. Please enter your phone number again." };
  if (!claims.bookingIds.includes(data.bookingId)) return { error: "Booking not found." };

  if (data.photos.some((p) => !isTrustedPhotoUrl(p))) return { error: "Invalid photo. Please upload it again." };
  if (data.type === "RETURN" && data.photos.length === 0) {
    return { error: "Please take at least one photo of the items you are returning." };
  }

  const storeroom = await prisma.storeroom.findUnique({ where: { id: claims.storeroomId } });
  if (!storeroom || !storeroom.isActive) return { error: "This storeroom is not available. Please contact the office." };

  const booking = await prisma.booking.findFirst({
    where: { id: data.bookingId, deletedAt: null },
    include: {
      ...BOOKING_ITEMS_INCLUDE,
      patron: { select: { phone: true } },
      user: { select: { phone: true } },
      handovers: { where: { storeroomId: storeroom.id }, select: { type: true } },
    },
  });
  if (!booking) return { error: "This booking is no longer active. Please contact the office." };
  if (data.type === "PICKUP" && booking.status !== "APPROVED") {
    return { error: "This booking is no longer active. Please contact the office." };
  }

  const expected = expectedItemsAt(booking, storeroom.id);
  const now = new Date();
  const win = handoverWindow(booking, storeroom);
  const hasPickup = booking.handovers.some((h) => h.type === "PICKUP");
  const hasReturn = booking.handovers.some((h) => h.type === "RETURN");

  if (data.type === "PICKUP") {
    if (hasPickup) return { error: "These items have already been collected." };
    if (now < win.pickupOpensAt) {
      return { error: `Collection opens at ${win.pickupOpensAt.toLocaleString("en-GH", { dateStyle: "medium", timeStyle: "short" })}.` };
    }
    if (now > win.pickupClosesAt) return { error: "This booking has ended. Please contact the office." };
  } else {
    if (!hasPickup) return { error: "These items have not been collected yet." };
    if (hasReturn) return { error: "These items have already been returned." };
  }

  // Every expected item must be accounted for, and nothing else.
  const expectedById = new Map(expected.map((e) => [e.itemId, e]));
  if (data.lines.length !== expected.length || data.lines.some((l) => !expectedById.has(l.itemId))) {
    return { error: "The item list is out of date. Please start again." };
  }

  const lines = data.lines.map((l) => {
    const exp = expectedById.get(l.itemId)!;
    // Fewer than expected is "incomplete" whatever the visitor picked.
    const condition = l.quantity < exp.quantity && l.condition === "GOOD" ? "INCOMPLETE" as const : l.condition;
    return { itemId: l.itemId, expectedQuantity: exp.quantity, quantity: l.quantity, condition };
  });
  const reportedIssue = lines.some((l) => l.condition !== "GOOD");

  let handoverId: string;
  try {
    handoverId = await prisma.$transaction(async (tx) => {
      const h = await tx.itemHandover.create({
        data: {
          bookingId: booking.id,
          storeroomId: storeroom.id,
          type: data.type,
          name: data.name,
          phone: bookingSmsPhone(booking) ?? "",
          remarks: data.remarks || null,
          photos: data.photos,
          reportedIssue,
          lines: { create: lines },
        },
      });
      await rollUpBookingItemStatus(tx, booking.id);
      return h.id;
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return { error: data.type === "PICKUP" ? "These items have already been collected." : "These items have already been returned." };
    }
    throw e;
  }

  // Release the door code: on screen now, and by SMS for later.
  const contactPhone = bookingSmsPhone(booking);
  if (storeroom.accessCode && contactPhone) {
    try {
      await notifyStoreroomCode({
        phone: contactPhone,
        storeroomName: storeroom.name,
        accessCode: storeroom.accessCode,
        type: data.type,
        bookingTitle: booking.title,
      });
      await prisma.itemHandover.update({ where: { id: handoverId }, data: { codeSentAt: new Date() } });
    } catch (e) {
      console.error("[storeroom] code SMS failed:", e);
    }
  }

  sendPushToStaffWithPermission("checkin:perform", data.type === "PICKUP"
    ? {
        title: `Items collected — ${storeroom.name}`,
        body: `${data.name} collected the items for "${booking.title}"${reportedIssue ? " and reported a problem" : ""}.`,
        url: `/storerooms`,
        tag: `storeroom-pickup-${handoverId}`,
      }
    : {
        title: `Return to check — ${storeroom.name}`,
        body: `${data.name} returned the items for "${booking.title}"${reportedIssue ? " and reported a problem" : ""}. Please check them.`,
        url: `/storerooms`,
        tag: `storeroom-return-${handoverId}`,
      });

  auditLog({
    action: data.type === "PICKUP" ? "STOREROOM_PICKUP" : "STOREROOM_RETURN",
    entity: "Booking",
    entityId: booking.id,
    after: { handoverId, storeroomId: storeroom.id, reportedIssue },
  });
  revalidateStoreroomViews(booking.id);

  return {
    success: true as const,
    accessCode: storeroom.accessCode,
    storeroomName: storeroom.name,
    returnDueAt: data.type === "PICKUP" ? win.returnDueAt.toISOString() : null,
  };
}

// ═════════════════════════════════════════════════════════════════════════════
// Staff: storeroom management
// ═════════════════════════════════════════════════════════════════════════════

const StoreroomSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(500).optional().nullable(),
  accessCode: z.string().trim().max(32).optional().nullable(),
  pickupLeadMinutes: z.coerce.number().int().min(0).max(14 * 24 * 60),
  returnGraceMinutes: z.coerce.number().int().min(0).max(14 * 24 * 60),
  isActive: z.boolean().default(true),
});

export async function createStoreroom(raw: z.input<typeof StoreroomSchema>) {
  const session = await requirePerm("storerooms:manage");
  const parsed = StoreroomSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.errors[0].message };

  const room = await prisma.storeroom.create({
    data: { ...parsed.data, accessCode: parsed.data.accessCode || null, qrToken: newStoreroomQrToken() },
  });
  auditLog({ userId: session.sub, action: "CREATE", entity: "Storeroom", entityId: room.id, after: { name: room.name } });
  revalidateStoreroomViews();
  return { id: room.id };
}

export async function updateStoreroom(id: string, raw: z.input<typeof StoreroomSchema>) {
  const session = await requirePerm("storerooms:manage");
  const parsed = StoreroomSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.errors[0].message };

  const before = await prisma.storeroom.findUniqueOrThrow({ where: { id } });
  const room = await prisma.storeroom.update({
    where: { id },
    data: { ...parsed.data, accessCode: parsed.data.accessCode || null },
  });
  auditLog({
    userId: session.sub,
    action: before.accessCode !== room.accessCode ? "UPDATE_STOREROOM_CODE" : "UPDATE",
    entity: "Storeroom",
    entityId: id,
    // Never write the code itself to the audit log.
    before: { name: before.name, isActive: before.isActive, pickupLeadMinutes: before.pickupLeadMinutes, returnGraceMinutes: before.returnGraceMinutes },
    after: { name: room.name, isActive: room.isActive, pickupLeadMinutes: room.pickupLeadMinutes, returnGraceMinutes: room.returnGraceMinutes },
  });
  revalidateStoreroomViews();
  return { id };
}

/** New QR token — previously printed posters stop working. */
export async function regenerateStoreroomQr(id: string) {
  const session = await requirePerm("storerooms:manage");
  await prisma.storeroom.update({ where: { id }, data: { qrToken: newStoreroomQrToken() } });
  auditLog({ userId: session.sub, action: "REGENERATE_QR", entity: "Storeroom", entityId: id });
  revalidateStoreroomViews();
  return { ok: true };
}

// ═════════════════════════════════════════════════════════════════════════════
// Staff: return verification
// ═════════════════════════════════════════════════════════════════════════════

const VerifySchema = z.object({
  handoverId: z.string().min(1),
  lines: z.array(z.object({
    lineId: z.string().min(1),
    staffCondition: z.enum(["GOOD", "DAMAGED", "INCOMPLETE"]),
  })).min(1),
  note: z.string().trim().max(1000).optional(),
  confirmed: z.literal(true, { errorMap: () => ({ message: "Confirm you have physically received and checked the items." }) }),
});

/**
 * A staff member confirms they physically received and checked a return.
 * Any line not GOOD keeps the booking open as RETURN_ISSUE until resolved.
 */
export async function verifyStoreroomReturn(raw: z.input<typeof VerifySchema>) {
  const session = await requirePerm("checkin:perform");
  const parsed = VerifySchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.errors[0].message };
  const data = parsed.data;

  const handover = await prisma.itemHandover.findUnique({
    where: { id: data.handoverId },
    include: { lines: { select: { id: true } }, booking: { select: { id: true, title: true } }, storeroom: { select: { name: true } } },
  });
  if (!handover || handover.type !== "RETURN") return { error: "Return not found." };
  if (handover.verifiedAt) return { error: "This return has already been checked." };

  const lineIds = new Set(handover.lines.map((l) => l.id));
  if (data.lines.length !== lineIds.size || data.lines.some((l) => !lineIds.has(l.lineId))) {
    return { error: "Please record the condition of every item." };
  }
  const staffIssue = data.lines.some((l) => l.staffCondition !== "GOOD");

  const updated = await prisma.$transaction(async (tx) => {
    // Guard against two staff verifying at once.
    const res = await tx.itemHandover.updateMany({
      where: { id: handover.id, verifiedAt: null },
      data: { verifiedAt: new Date(), verifiedById: session.sub, verifiedNote: data.note || null, staffIssue },
    });
    if (res.count === 0) return false;
    for (const l of data.lines) {
      await tx.itemHandoverLine.update({ where: { id: l.lineId }, data: { staffCondition: l.staffCondition } });
    }
    await rollUpBookingItemStatus(tx, handover.bookingId);
    return true;
  });
  if (!updated) return { error: "This return has already been checked." };

  if (staffIssue) {
    sendPushToStaffWithPermission("storerooms:manage", {
      title: `Return problem — ${handover.storeroom.name}`,
      body: `Items for "${handover.booking.title}" came back damaged or incomplete.`,
      url: `/bookings/${handover.bookingId}`,
      tag: `storeroom-issue-${handover.id}`,
    });
  }

  auditLog({ userId: session.sub, action: "STOREROOM_RETURN_VERIFIED", entity: "Booking", entityId: handover.bookingId, after: { handoverId: handover.id, staffIssue } });
  revalidateStoreroomViews(handover.bookingId);
  return { success: true, staffIssue };
}

const ResolveSchema = z.object({
  handoverId: z.string().min(1),
  note: z.string().trim().min(3, "Describe how the problem was resolved.").max(1000),
});

/** Close out a damaged/incomplete return (repaired, replaced, charged, written off…). */
export async function resolveStoreroomReturnIssue(raw: z.input<typeof ResolveSchema>) {
  const session = await requirePerm(["storerooms:manage", "bookings:approve"]);
  const parsed = ResolveSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.errors[0].message };

  const handover = await prisma.itemHandover.findUnique({ where: { id: parsed.data.handoverId } });
  if (!handover || handover.type !== "RETURN" || !handover.staffIssue) return { error: "Nothing to resolve." };
  if (handover.resolvedAt) return { error: "Already resolved." };

  await prisma.$transaction(async (tx) => {
    await tx.itemHandover.update({
      where: { id: handover.id },
      data: { resolvedAt: new Date(), resolvedById: session.sub, resolvedNote: parsed.data.note },
    });
    await rollUpBookingItemStatus(tx, handover.bookingId);
  });

  auditLog({ userId: session.sub, action: "STOREROOM_ISSUE_RESOLVED", entity: "Booking", entityId: handover.bookingId, after: { handoverId: handover.id } });
  revalidateStoreroomViews(handover.bookingId);
  return { success: true };
}

// ═════════════════════════════════════════════════════════════════════════════
// Staff: per-booking window override
// ═════════════════════════════════════════════════════════════════════════════

const WindowSchema = z.object({
  bookingId: z.string().min(1),
  pickupOpensAt: z.string().datetime().nullable().transform((v) => (v ? new Date(v) : null)),
  returnDueAt: z.string().datetime().nullable().transform((v) => (v ? new Date(v) : null)),
});

export async function updateBookingHandoverWindow(raw: z.input<typeof WindowSchema>) {
  const session = await requirePerm("bookings:approve");
  const parsed = WindowSchema.safeParse(raw);
  if (!parsed.success) return { error: "Invalid date." };
  const { bookingId, pickupOpensAt, returnDueAt } = parsed.data;

  const booking = await prisma.booking.findFirst({ where: { id: bookingId, deletedAt: null }, select: { endTime: true } });
  if (!booking) return { error: "Booking not found." };
  if (pickupOpensAt && pickupOpensAt >= booking.endTime) return { error: "Pickup must open before the booking ends." };
  if (pickupOpensAt && returnDueAt && returnDueAt <= pickupOpensAt) return { error: "Return must be due after pickup opens." };

  await prisma.booking.update({
    where: { id: bookingId },
    // Moving the due date gives the booker a fresh overdue reminder.
    data: { pickupOpensAt, returnDueAt, returnReminderSentAt: null },
  });
  auditLog({ userId: session.sub, action: "UPDATE_HANDOVER_WINDOW", entity: "Booking", entityId: bookingId, after: { pickupOpensAt, returnDueAt } });
  revalidateStoreroomViews(bookingId);
  return { success: true };
}
