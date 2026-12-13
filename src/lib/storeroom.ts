import "server-only";
import crypto from "crypto";
import { SignJWT, jwtVerify } from "jose";
import type { ItemPickupStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

/** Transaction client of our extended Prisma client (always called inside $transaction). */
type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

// ─── QR token ────────────────────────────────────────────────────────────────

/** Unguessable token for the storeroom's QR URL. */
export function newStoreroomQrToken(): string {
  return crypto.randomBytes(12).toString("base64url");
}

export function storeroomQrUrl(qrToken: string): string {
  const base = (process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/+$/, "");
  return `${base}/guest/storeroom/${qrToken}`;
}

// ─── Handover session token ──────────────────────────────────────────────────
// Issued after a phone lookup so the photo upload and the submit can trust
// which bookings the visitor proved ownership of, without a login.

const HANDOVER_AUDIENCE = "storeroom-handover";
const HANDOVER_TTL = "45m";

function handoverSecret() {
  return new TextEncoder().encode(process.env.JWT_SECRET!);
}

export interface HandoverClaims {
  storeroomId: string;
  bookingIds: string[];
}

export async function signHandoverToken(claims: HandoverClaims): Promise<string> {
  return new SignJWT({ sr: claims.storeroomId, b: claims.bookingIds })
    .setProtectedHeader({ alg: "HS256" })
    .setAudience(HANDOVER_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(HANDOVER_TTL)
    .sign(handoverSecret());
}

export async function verifyHandoverToken(token: string): Promise<HandoverClaims | null> {
  try {
    const { payload } = await jwtVerify(token, handoverSecret(), { audience: HANDOVER_AUDIENCE });
    if (typeof payload.sr !== "string" || !Array.isArray(payload.b)) return null;
    return { storeroomId: payload.sr, bookingIds: payload.b.filter((x): x is string => typeof x === "string") };
  } catch {
    return null;
  }
}

// ─── Phone matching ──────────────────────────────────────────────────────────

/** Last 9 digits of a phone number, or null if it is too short to be safe. */
export function phoneSearchDigits(phone: string): string | null {
  const digits = phone.replace(/\D/g, "");
  return digits.length < 9 ? null : digits.slice(-9);
}

export function bookingPhoneFilter(searchDigits: string): Prisma.BookingWhereInput {
  return {
    OR: [
      { contactPhone: { contains: searchDigits } },
      { patron: { phone: { contains: searchDigits } } },
      { user: { phone: { contains: searchDigits } } },
    ],
  };
}

/** Who to text about a booking's items: the named collector first, then the booker. */
export function bookingSmsPhone(b: {
  contactPhone: string | null;
  patron?: { phone: string | null } | null;
  user?: { phone: string | null } | null;
}): string | null {
  return b.contactPhone ?? b.patron?.phone ?? b.user?.phone ?? null;
}

/** Store phones as digits only so the last-9-digits lookup always matches. */
export function normalizePhoneDigits(phone: string): string {
  return phone.replace(/\D/g, "");
}

// ─── Expected items ──────────────────────────────────────────────────────────

/** Include this on a booking query to feed `expectedItems`. */
export const BOOKING_ITEMS_INCLUDE = {
  lineItems: {
    select: {
      quantity: true,
      item: { select: { id: true, name: true, unit: true, storeroomId: true } },
      bundle: {
        select: {
          components: {
            select: {
              quantity: true,
              item: { select: { id: true, name: true, unit: true, storeroomId: true } },
            },
          },
        },
      },
    },
  },
} satisfies Prisma.BookingInclude;

type BookingWithItems = Prisma.BookingGetPayload<{ include: typeof BOOKING_ITEMS_INCLUDE }>;

export interface ExpectedItem {
  itemId: string;
  name: string;
  unit: string;
  storeroomId: string | null;
  quantity: number;
}

/** Physical items a booking takes out, with bundles expanded and duplicates summed. */
export function expectedItems(booking: Pick<BookingWithItems, "lineItems">): ExpectedItem[] {
  const byId = new Map<string, ExpectedItem>();
  const add = (item: { id: string; name: string; unit: string; storeroomId: string | null }, qty: number) => {
    const existing = byId.get(item.id);
    if (existing) existing.quantity += qty;
    else byId.set(item.id, { itemId: item.id, name: item.name, unit: item.unit, storeroomId: item.storeroomId, quantity: qty });
  };
  for (const line of booking.lineItems) {
    if (line.item) add(line.item, line.quantity);
    for (const c of line.bundle?.components ?? []) add(c.item, c.quantity * line.quantity);
  }
  return [...byId.values()];
}

export function expectedItemsAt(booking: Pick<BookingWithItems, "lineItems">, storeroomId: string) {
  return expectedItems(booking).filter((i) => i.storeroomId === storeroomId);
}

// ─── Windows ─────────────────────────────────────────────────────────────────

export interface HandoverWindow {
  pickupOpensAt: Date;
  pickupClosesAt: Date;
  returnDueAt: Date;
}

/**
 * Pickup opens `pickupLeadMinutes` before the booking starts and closes when it
 * ends; the return is due `returnGraceMinutes` after it ends. A manager can
 * override either end on the booking itself.
 */
export function handoverWindow(
  booking: { startTime: Date; endTime: Date; pickupOpensAt: Date | null; returnDueAt: Date | null },
  storeroom: { pickupLeadMinutes: number; returnGraceMinutes: number },
): HandoverWindow {
  const pickupOpensAt =
    booking.pickupOpensAt ?? new Date(booking.startTime.getTime() - storeroom.pickupLeadMinutes * 60_000);
  const returnDueAt =
    booking.returnDueAt ?? new Date(booking.endTime.getTime() + storeroom.returnGraceMinutes * 60_000);
  return { pickupOpensAt, pickupClosesAt: booking.endTime, returnDueAt };
}

// ─── Booking roll-up ─────────────────────────────────────────────────────────

/**
 * Recompute Booking.itemStatus / pickedUpAt / returnedAt from its handovers.
 * A booking whose items span several storerooms only counts as returned once
 * every storeroom's return has been verified by staff.
 */
export async function rollUpBookingItemStatus(db: Tx, bookingId: string): Promise<ItemPickupStatus | null> {
  const booking = await db.booking.findUniqueOrThrow({
    where: { id: bookingId },
    include: {
      ...BOOKING_ITEMS_INCLUDE,
      handovers: { select: { type: true, storeroomId: true, createdAt: true, verifiedAt: true, staffIssue: true, resolvedAt: true } },
    },
  });

  const needed = new Set(
    expectedItems(booking).map((i) => i.storeroomId).filter((s): s is string => !!s),
  );
  const pickups = booking.handovers.filter((h) => h.type === "PICKUP");
  const returns = booking.handovers.filter((h) => h.type === "RETURN");

  let status: ItemPickupStatus | null = null;
  let returnedAt: Date | null = null;

  if (returns.some((r) => r.staffIssue && !r.resolvedAt)) {
    status = "RETURN_ISSUE";
  } else if (needed.size > 0 && [...needed].every((s) => returns.some((r) => r.storeroomId === s))) {
    const allVerified = returns.every((r) => r.verifiedAt);
    status = allVerified ? "RETURNED" : "RETURN_SUBMITTED";
    if (allVerified) {
      returnedAt = new Date(Math.max(...returns.map((r) => (r.resolvedAt ?? r.verifiedAt!).getTime())));
    }
  } else if (pickups.length > 0) {
    status = "PICKED_UP";
  }

  const pickedUpAt = pickups.length
    ? new Date(Math.min(...pickups.map((p) => p.createdAt.getTime())))
    : null;

  await db.booking.update({
    where: { id: bookingId },
    data: { itemStatus: status, pickedUpAt, returnedAt },
  });
  return status;
}

/** Item statuses where the items are still out or not yet signed off. */
export const OPEN_ITEM_STATUSES: ItemPickupStatus[] = ["PICKED_UP", "RETURN_SUBMITTED", "RETURN_ISSUE"];

/** Only accept photo URLs our own upload route produced. */
export function isTrustedPhotoUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && u.hostname === "cdn.sanity.io";
  } catch {
    return false;
  }
}
