import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => {
  const tx = {
    facilityPricing: { findMany: vi.fn(), upsert: vi.fn() },
    facilityTimeSlot: { count: vi.fn(), findMany: vi.fn(), createMany: vi.fn() },
  };
  return { tx, facility: { count: vi.fn() }, $transaction: (run: (client: typeof tx) => unknown) => run(tx) };
});
const requirePerm = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db/prisma", () => ({ prisma: db }));
vi.mock("@/lib/auth/guards", () => ({ requirePerm }));
vi.mock("@/lib/audit", () => ({ auditLog: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { saveCorporatePrices } from "./corporate.actions";

const slot = { dayOfWeek: 2, startTime: "08:00", endTime: "12:00", label: "Morning", isFlexible: false, maxBookings: 1 };

describe("saveCorporatePrices", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requirePerm.mockResolvedValue({ sub: "manager" });
    db.facility.count.mockResolvedValue(1);
    db.tx.facilityPricing.findMany.mockResolvedValue([]);
    db.tx.facilityTimeSlot.count.mockResolvedValue(0);
    db.tx.facilityTimeSlot.findMany.mockResolvedValue([slot]);
  });

  it("asks for permission before anything else", async () => {
    requirePerm.mockRejectedValue(new Error("Forbidden"));
    await expect(saveCorporatePrices([{ facilityId: "hall", price: 5, offered: true }])).rejects.toThrow("Forbidden");
    expect(db.facility.count).not.toHaveBeenCalled();
  });

  it("never offers a venue free or without a price", async () => {
    expect(await saveCorporatePrices([{ facilityId: "hall", price: 0, offered: true }])).toHaveProperty("error");
    expect(await saveCorporatePrices([{ facilityId: "hall", price: null, offered: true }])).toHaveProperty("error");
    expect(db.tx.facilityPricing.upsert).not.toHaveBeenCalled();
  });

  it("gives a newly offered venue its regular hours", async () => {
    expect(await saveCorporatePrices([{ facilityId: "hall", price: 1500.5, offered: true }])).toEqual({ success: true, saved: 1 });
    expect(db.tx.facilityTimeSlot.createMany).toHaveBeenCalledWith({
      data: [{ ...slot, facilityId: "hall", category: "CORPORATE" }],
    });
  });

  it("leaves corporate hours alone once a venue has had some", async () => {
    db.tx.facilityTimeSlot.count.mockResolvedValue(3);
    await saveCorporatePrices([{ facilityId: "hall", price: 2000, offered: true }]);
    expect(db.tx.facilityTimeSlot.createMany).not.toHaveBeenCalled();
  });

  it("keeps the last price when a venue is withdrawn and its price cleared", async () => {
    db.tx.facilityPricing.findMany.mockResolvedValue([{ facilityId: "hall", price: "900", isActive: true }]);
    await saveCorporatePrices([{ facilityId: "hall", price: null, offered: false }]);
    expect(db.tx.facilityPricing.upsert.mock.calls[0][0].update).toEqual({ price: 900, isActive: false });
  });
});
