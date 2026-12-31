import { describe, expect, it } from "vitest";
import { clockTime, corporateDonation, openFullDay, rangeOf, startOptions, windowRange, type CorporateDay } from "./corporate-hours";

const window = (startTime: string, endTime: string, hourly = 500, maxBookings = 1) => ({ startTime, endTime, hourly, maxBookings });
const at = (hour: number) => hour * 60;
const day: CorporateDay = { windows: [window("08:00", "22:00")], fullDay: 4000 };

describe("corporateDonation", () => {
  it("multiplies the hourly donation by the hours", () => {
    expect(corporateDonation(day, { start: at(9), end: at(12) })).toEqual({ total: 1500, unit: 500, source: "HOURLY" });
    const pesewas = { windows: [window("08:00", "22:00", 0.1)], fullDay: null };
    expect(corporateDonation(pesewas, { start: at(9), end: at(12) })).toMatchObject({ total: 0.3 });
  });

  it("uses the full day donation for the whole day, even when hours would come to less", () => {
    expect(corporateDonation({ ...day, fullDay: 9000 }, { start: at(8), end: at(22) })).toMatchObject({ total: 9000, source: "FULL_DAY" });
  });

  it("never asks more for some hours than for the full day", () => {
    expect(corporateDonation(day, { start: at(8), end: at(16) })).toMatchObject({ total: 4000, source: "HOURLY" });
    expect(corporateDonation(day, { start: at(8), end: at(17) })).toMatchObject({ total: 4000, source: "FULL_DAY" });
  });

  it("counts every hour when a venue has no full day donation", () => {
    expect(corporateDonation({ ...day, fullDay: null }, { start: at(8), end: at(22) })).toMatchObject({ total: 7000, source: "HOURLY" });
  });

  it("refuses part hours, times outside the window, and days without hours", () => {
    expect(corporateDonation(day, { start: at(9), end: at(9) + 90 })).toHaveProperty("error");
    expect(corporateDonation(day, { start: at(9), end: at(9) })).toHaveProperty("error");
    expect(corporateDonation(day, { start: at(7), end: at(9) })).toHaveProperty("error");
    expect(corporateDonation({ windows: [], fullDay: 4000 }, { start: at(9), end: at(10) })).toHaveProperty("error");
  });

  it("refuses a booking that runs on into the next day", () => {
    const range = rangeOf(new Date(2027, 0, 5, 9), new Date(2027, 0, 6, 10));
    expect(range).toEqual({ start: at(9), end: at(34) });
    expect(corporateDonation(day, range)).toHaveProperty("error");
  });

  it("does not let hours cross the gap between two windows, but the full day does", () => {
    const split = { windows: [window("08:00", "12:00"), window("14:00", "18:00")], fullDay: 3000 };
    expect(corporateDonation(split, { start: at(11), end: at(15) })).toHaveProperty("error");
    expect(corporateDonation(split, { start: at(8), end: at(18) })).toMatchObject({ total: 3000, source: "FULL_DAY" });
  });

  it("follows a window past midnight", () => {
    const night = { windows: [window("22:00", "04:00")], fullDay: null };
    expect(windowRange(night.windows[0])).toEqual({ start: at(22), end: at(28) });
    expect(corporateDonation(night, { start: at(23), end: at(26) })).toMatchObject({ total: 1500 });
    expect(clockTime(at(26))).toBe("02:00");
  });
});

describe("startOptions", () => {
  it("stops before the next booking and starts again after it", () => {
    const options = startOptions([window("08:00", "14:00")], [{ start: at(10), end: at(12) }], 0);
    expect(options).toEqual([
      { start: at(8), maxHours: 2 },
      { start: at(8) + 30, maxHours: 1 },
      { start: at(9), maxHours: 1 },
      { start: at(12), maxHours: 2 },
      { start: at(12) + 30, maxHours: 1 },
      { start: at(13), maxHours: 1 },
    ]);
  });

  it("leaves out times that are too soon", () => {
    expect(startOptions([window("08:00", "11:00")], [], at(9) + 1).map((o) => o.start)).toEqual([at(9) + 30, at(10)]);
  });

  it("allows side by side bookings up to the window's limit", () => {
    expect(startOptions([window("08:00", "09:00", 500, 2)], [{ start: at(8), end: at(9) }], 0)).toHaveLength(1);
  });

  it("only offers times the server accepts", () => {
    const busy = [{ start: at(11), end: at(13) }];
    for (const { start, maxHours } of startOptions(day.windows, busy, 0)) {
      expect(corporateDonation(day, { start, end: start + maxHours * 60 })).not.toHaveProperty("error");
    }
  });
});

describe("openFullDay", () => {
  it("needs a donation and a completely open day", () => {
    expect(openFullDay(day, [], 0)).toEqual({ start: at(8), end: at(22) });
    expect(openFullDay(day, [{ start: at(20), end: at(21) }], 0)).toBeNull();
    expect(openFullDay({ ...day, fullDay: null }, [], 0)).toBeNull();
    expect(openFullDay(day, [], at(9))).toBeNull();
  });
});
