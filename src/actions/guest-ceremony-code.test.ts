import { beforeEach, describe, expect, it, vi } from "vitest";

const tx = vi.hoisted(() => ({
  $executeRaw: vi.fn(),
  $executeRawUnsafe: vi.fn(),
  $queryRaw: vi.fn(),
  $queryRawUnsafe: vi.fn(),
  ceremonyBookingCode: { findFirst: vi.fn() },
}));

vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    facility: { findFirst: vi.fn().mockResolvedValue({ id: "hall" }) },
    maintenanceRequest: { findFirst: vi.fn().mockResolvedValue(null) },
    ceremonyDateOverride: {
      findUnique: vi.fn().mockResolvedValue(null),
      findFirst: vi.fn().mockResolvedValue(null),
      findMany: vi.fn().mockResolvedValue([]),
    },
    user: { findFirst: vi.fn().mockResolvedValue({ id: "guest", isPatron: true }) },
    $transaction: (run: (client: typeof tx) => unknown) => run(tx),
  },
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => ({ get: () => undefined }) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/redis", () => ({ rateLimit: async () => ({ allowed: true }) }));
vi.mock("server-only", () => ({}));

import { createGuestBooking } from "./booking.actions";

/** The first Saturday of next month, a ceremony day. */
function ceremonyDay(hour: number) {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() + 1, 1, hour);
  d.setDate(1 + ((6 - d.getDay() + 7) % 7));
  return d;
}

const book = (category: string) =>
  createGuestBooking({
    facilityId: "hall",
    category,
    title: "Ceremony",
    startTime: ceremonyDay(10),
    endTime: ceremonyDay(12),
    useAirConditioner: false,
    guestName: "Test Guest",
    guestEmail: "guest@example.com",
    guestPhone: "0240000000",
    acceptedTerms: ["BOOKING_TERMS", "ITEM_BOOKING_TERMS"],
    ceremonyCodeId: "code",
  });

describe("guest ceremony payment codes", () => {
  beforeEach(() => tx.ceremonyBookingCode.findFirst.mockReset());

  it("refuses a naming code for a wedding", async () => {
    tx.ceremonyBookingCode.findFirst.mockResolvedValue({ ceremonyType: "NAMING", facilityId: "hall", expiresAt: null });
    expect(await book("WEDDING")).toEqual({ error: "This donation code is for a different ceremony type." });
  });

  it("gets past the type check when the code matches, and still checks the venue", async () => {
    tx.ceremonyBookingCode.findFirst.mockResolvedValue({ ceremonyType: "WEDDING", facilityId: "other", expiresAt: null });
    expect(await book("WEDDING")).toEqual({ error: "This donation code was issued for a different venue." });
  });
});
