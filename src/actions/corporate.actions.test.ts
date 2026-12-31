import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => {
  const tx = {
    facilityPricing: { findMany: vi.fn(), upsert: vi.fn() },
    facility: { findUniqueOrThrow: vi.fn() },
    facilityTimeSlot: { count: vi.fn(), createMany: vi.fn() },
  };
  return { tx, facility: { count: vi.fn() }, $transaction: (run: (client: typeof tx) => unknown) => run(tx) };
});
const requirePerm = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db/prisma", () => ({ prisma: db }));
vi.mock("@/lib/auth/guards", () => ({ requirePerm }));
vi.mock("@/lib/audit", () => ({ auditLog: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { saveCorporatePrices } from "./corporate.actions";

const row = { facilityId: "hall", price: 500 as number | null, fullDayPrice: null as number | null, offered: true };

describe("saveCorporatePrices", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requirePerm.mockResolvedValue({ sub: "manager" });
    db.facility.count.mockResolvedValue(1);
    db.tx.facilityPricing.findMany.mockResolvedValue([]);
    db.tx.facilityTimeSlot.count.mockResolvedValue(0);
    db.tx.facility.findUniqueOrThrow.mockResolvedValue({ availableDays: [2, 6], availableFrom: "08:00", availableTo: "22:00" });
  });

  it("asks for permission before anything else", async () => {
    requirePerm.mockRejectedValue(new Error("Forbidden"));
    await expect(saveCorporatePrices([{ ...row, price: 5 }])).rejects.toThrow("Forbidden");
    expect(db.facility.count).not.toHaveBeenCalled();
  });

  it("never offers a venue free or without a price", async () => {
    expect(await saveCorporatePrices([{ ...row, price: 0 }])).toHaveProperty("error");
    expect(await saveCorporatePrices([{ ...row, price: null }])).toHaveProperty("error");
    expect(db.tx.facilityPricing.upsert).not.toHaveBeenCalled();
  });

  it("opens a newly offered venue to companies for its opening hours", async () => {
    expect(await saveCorporatePrices([{ ...row, price: 1500.5 }])).toEqual({ success: true, saved: 1 });
    expect(db.tx.facilityTimeSlot.createMany).toHaveBeenCalledWith({
      data: [2, 6].map((dayOfWeek) => expect.objectContaining({
        facilityId: "hall", category: "CORPORATE", dayOfWeek, startTime: "08:00", endTime: "22:00",
      })),
    });
  });

  it("leaves corporate hours alone once a venue has had some", async () => {
    db.tx.facilityTimeSlot.count.mockResolvedValue(3);
    await saveCorporatePrices([{ ...row, price: 2000 }]);
    expect(db.tx.facilityTimeSlot.createMany).not.toHaveBeenCalled();
  });

  it("keeps the last price when a venue is withdrawn and its price cleared", async () => {
    db.tx.facilityPricing.findMany.mockResolvedValue([{ facilityId: "hall", price: "900", fullDayPrice: "5000", isActive: true }]);
    await saveCorporatePrices([{ ...row, price: null, offered: false }]);
    expect(db.tx.facilityPricing.upsert.mock.calls[0][0].update).toEqual({ price: 900, fullDayPrice: null, isActive: false });
  });

  it("saves a full day donation, but never one below an hour's", async () => {
    await saveCorporatePrices([{ ...row, fullDayPrice: 4000 }]);
    expect(db.tx.facilityPricing.upsert.mock.calls[0][0].update).toEqual({ price: 500, fullDayPrice: 4000, isActive: true });
    expect(await saveCorporatePrices([{ ...row, fullDayPrice: 400 }])).toHaveProperty("error");
    expect(await saveCorporatePrices([{ ...row, price: null, fullDayPrice: 4000, offered: false }])).toHaveProperty("error");
  });
});
