import { describe, expect, it } from "vitest";
import { bookingDateError } from "./booking-window";

const now = new Date(2027, 0, 1, 9);
const inDays = (days: number, hour = 20) => new Date(2027, 0, 1 + days, hour);

describe("bookingDateError", () => {
  it("lets companies and ceremonies book a year ahead", () => {
    for (const category of ["CORPORATE", "WEDDING", "NAMING"]) {
      expect(bookingDateError(category, inDays(365), now)).toBeNull();
      expect(bookingDateError(category, inDays(366), now)).toContain("1 year");
    }
  });

  it("keeps other bookings to a month, up to the end of the last day", () => {
    expect(bookingDateError("GENERAL", inDays(30), now)).toBeNull();
    expect(bookingDateError("GENERAL", inDays(31), now)).toContain("1 month");
  });

  it("refuses a time that has passed", () => {
    expect(bookingDateError("CORPORATE", inDays(0, 8), now)).toContain("already passed");
  });
});
