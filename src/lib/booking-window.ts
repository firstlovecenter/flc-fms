import { isCeremonyCategory } from "@/lib/ceremony-utils";
import { isCorporateCategory } from "@/lib/corporate";

/** Maximum calendar days ahead a regular booking start may be scheduled. */
export const MAX_BOOKING_ADVANCE_DAYS = 30;

/** Ceremony bookings (weddings, naming ceremonies) may be scheduled up to a year ahead. */
export const MAX_CEREMONY_BOOKING_ADVANCE_DAYS = 365;

/** Companies plan ahead too: conferences and annual meetings, up to a year. */
export const MAX_CORPORATE_BOOKING_ADVANCE_DAYS = 365;

/** Minimum hours before slot start that a booking may be placed. */
export const MIN_BOOKING_NOTICE_HOURS = 18;

export const MAX_BOOKING_ADVANCE_ERROR =
  "Bookings can only be made up to 1 month in advance. Please select an earlier date.";

export const MAX_CEREMONY_BOOKING_ADVANCE_ERROR =
  "Ceremony bookings can only be made up to 1 year in advance. Please select an earlier date.";

export const MAX_CORPORATE_BOOKING_ADVANCE_ERROR =
  "Corporate bookings can only be made up to 1 year in advance. Please select an earlier date.";

/** How far ahead a kind of booking can be made, and what to say past that. */
export function bookingAdvance(category: string): { days: number; error: string } {
  if (isCeremonyCategory(category)) {
    return { days: MAX_CEREMONY_BOOKING_ADVANCE_DAYS, error: MAX_CEREMONY_BOOKING_ADVANCE_ERROR };
  }
  if (isCorporateCategory(category)) {
    return { days: MAX_CORPORATE_BOOKING_ADVANCE_DAYS, error: MAX_CORPORATE_BOOKING_ADVANCE_ERROR };
  }
  return { days: MAX_BOOKING_ADVANCE_DAYS, error: MAX_BOOKING_ADVANCE_ERROR };
}

/** Why a start time cannot be booked, or null when it can. */
export function bookingDateError(category: string, startTime: Date, now = new Date()): string | null {
  if (startTime.getTime() < now.getTime()) return "This time has already passed. Please choose a later one.";
  const { days, error } = bookingAdvance(category);
  return isBeyondMaxBookingAdvance(startTime, now, days) ? error : null;
}

export function isBeyondMaxBookingAdvance(
  date: Date,
  now = new Date(),
  maxDays: number = MAX_BOOKING_ADVANCE_DAYS,
): boolean {
  const latest = new Date(now);
  latest.setDate(latest.getDate() + maxDays);
  latest.setHours(23, 59, 59, 999);
  return date.getTime() > latest.getTime();
}
