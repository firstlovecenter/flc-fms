import "server-only";

import {
  DEFAULT_BOOKING_CONTENT,
  type BookingContentPayload,
  type BookingFaqItem,
  type BookingTermItem,
} from "@/lib/booking-content-defaults";
import { prisma } from "@/lib/db/prisma";

/**
 * Booking FAQs and terms are one JSON document, stored in site_settings under
 * this key and edited at /bookings/content. With no row, the defaults apply.
 */
const SETTING_KEY = "bookingContent";

function sanitizeFaq(items: unknown): BookingFaqItem[] {
  if (!Array.isArray(items)) return [];
  return items
    .map((item) => {
      const record = item as Record<string, unknown>;
      return {
        question: String(record?.question ?? "").trim(),
        answer: String(record?.answer ?? "").trim(),
      };
    })
    .filter((item) => item.question && item.answer);
}

function sanitizeTerms(items: unknown): BookingTermItem[] {
  if (!Array.isArray(items)) return [];
  return items
    .map((item) => {
      const record = item as Record<string, unknown>;
      const bullets = Array.isArray(record?.bullets)
        ? (record.bullets as unknown[])
            .map((b) => String(b ?? "").trim())
            .filter(Boolean)
        : [];
      return {
        title: String(record?.title ?? "").trim(),
        body: String(record?.body ?? "").trim(),
        bullets,
      };
    })
    .filter((item) => item.title);
}

function sanitizeItemTerms(items: unknown): string[] {
  if (!Array.isArray(items)) return [];
  return items
    .map((item) => String(item ?? "").trim())
    .filter(Boolean);
}

function normalizePayload(raw: Partial<BookingContentPayload> | null | undefined): BookingContentPayload {
  return {
    bookingTermsTitle: String(raw?.bookingTermsTitle ?? DEFAULT_BOOKING_CONTENT.bookingTermsTitle).trim() || DEFAULT_BOOKING_CONTENT.bookingTermsTitle,
    bookingTermsIntro: String(raw?.bookingTermsIntro ?? DEFAULT_BOOKING_CONTENT.bookingTermsIntro).trim() || DEFAULT_BOOKING_CONTENT.bookingTermsIntro,
    bookingTerms: sanitizeTerms(raw?.bookingTerms),
    bookingFaqTitle: String(raw?.bookingFaqTitle ?? DEFAULT_BOOKING_CONTENT.bookingFaqTitle).trim() || DEFAULT_BOOKING_CONTENT.bookingFaqTitle,
    bookingFaq: sanitizeFaq(raw?.bookingFaq),
    itemTermsTitle: String(raw?.itemTermsTitle ?? DEFAULT_BOOKING_CONTENT.itemTermsTitle).trim() || DEFAULT_BOOKING_CONTENT.itemTermsTitle,
    itemTermsIntro: String(raw?.itemTermsIntro ?? DEFAULT_BOOKING_CONTENT.itemTermsIntro).trim() || DEFAULT_BOOKING_CONTENT.itemTermsIntro,
    itemTerms: sanitizeItemTerms(raw?.itemTerms),
  };
}

function withDefaults(payload: BookingContentPayload): BookingContentPayload {
  return {
    ...payload,
    bookingTerms: payload.bookingTerms.length > 0 ? payload.bookingTerms : DEFAULT_BOOKING_CONTENT.bookingTerms,
    bookingFaq: payload.bookingFaq.length > 0 ? payload.bookingFaq : DEFAULT_BOOKING_CONTENT.bookingFaq,
    itemTerms: payload.itemTerms.length > 0 ? payload.itemTerms : DEFAULT_BOOKING_CONTENT.itemTerms,
  };
}

export async function getBookingContent(): Promise<BookingContentPayload> {
  try {
    const row = await prisma.siteSetting.findUnique({ where: { key: SETTING_KEY } });
    if (!row) return DEFAULT_BOOKING_CONTENT;
    return withDefaults(normalizePayload(JSON.parse(row.value)));
  } catch (error) {
    console.error("Error loading booking content:", error);
    return DEFAULT_BOOKING_CONTENT;
  }
}

export async function saveBookingContent(
  payload: BookingContentPayload
): Promise<{ success: boolean; error?: string }> {
  const value = JSON.stringify(withDefaults(normalizePayload(payload)));

  try {
    await prisma.siteSetting.upsert({
      where: { key: SETTING_KEY },
      create: { key: SETTING_KEY, value },
      update: { value },
    });
    return { success: true };
  } catch (error) {
    console.error("Error saving booking content:", error);
    return { success: false, error: "Failed to save booking content." };
  }
}
