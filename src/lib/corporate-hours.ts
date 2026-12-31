import { toMinutes } from "@/lib/time-utils";

/**
 * How long a corporate booking lasts and what the donation comes to. The
 * booking form and the server both use this, so they always agree; the server
 * never takes an amount from the form.
 *
 * Times are minutes since midnight on the booking's day. A window that runs
 * past midnight ends after 1440, so 22:00 to 04:00 is 1320 to 1680.
 */
export type Range = { start: number; end: number };

export type CorporateWindow = {
  startTime: string;
  endTime: string;
  maxBookings: number;
  /** Donation for one hour in this window. */
  hourly: number;
};

export type CorporateDay = {
  windows: CorporateWindow[];
  /** Donation for the whole day, or null when the venue has none. */
  fullDay: number | null;
};

export type CorporateDonation = {
  total: number;
  /** What `total` is made of: one hour's donation, or the full day's. */
  unit: number;
  source: "HOURLY" | "FULL_DAY";
};

const HOUR = 60;
const DAY = 24 * HOUR;
/** Bookings start on the hour or half hour, counted from when the venue opens. */
const START_STEP = 30;

/** The full day donation from a venue's saved amounts, on a given weekday. */
export function corporateFullDay(pricing: { fullDayPrice: unknown; freeDays: number[] }, dayOfWeek: number): number | null {
  if (pricing.fullDayPrice === null) return null;
  return pricing.freeDays.includes(dayOfWeek) ? 0 : Number(pricing.fullDayPrice);
}

export function windowRange({ startTime, endTime }: Pick<CorporateWindow, "startTime" | "endTime">): Range {
  const start = toMinutes(startTime);
  const end = toMinutes(endTime);
  return { start, end: end > start ? end : end + DAY };
}

export function rangeOf(startTime: Date, endTime: Date): Range {
  const start = startTime.getHours() * HOUR + startTime.getMinutes();
  return { start, end: start + (endTime.getTime() - startTime.getTime()) / 60_000 };
}

/** "17:30" for 1050, and "04:00" for 1680. */
export function clockTime(minutes: number): string {
  const time = minutes % DAY;
  return `${String(Math.floor(time / HOUR)).padStart(2, "0")}:${String(time % HOUR).padStart(2, "0")}`;
}

/** From the first opening to the last closing, or null on a day with no hours. */
export function wholeDay(windows: CorporateWindow[]): Range | null {
  if (windows.length === 0) return null;
  const ranges = windows.map(windowRange);
  return { start: Math.min(...ranges.map((r) => r.start)), end: Math.max(...ranges.map((r) => r.end)) };
}

const contains = (outer: Range, inner: Range) => inner.start >= outer.start && inner.end <= outer.end;
const windowFor = (windows: CorporateWindow[], range: Range) => windows.find((w) => contains(windowRange(w), range));

/**
 * The donation for a time range, or why it cannot be booked. Hours never come
 * to more than the full day does.
 */
export function corporateDonation(day: CorporateDay, range: Range): CorporateDonation | { error: string } {
  const whole = wholeDay(day.windows);
  if (!whole) return { error: "This venue has no corporate hours on that day. Please choose another day." };

  if (day.fullDay !== null && range.start === whole.start && range.end === whole.end) {
    return { total: day.fullDay, unit: day.fullDay, source: "FULL_DAY" };
  }

  const window = windowFor(day.windows, range);
  if (!window) return { error: "These times are outside the venue's corporate hours. Please choose other times." };

  const minutes = range.end - range.start;
  if (minutes < HOUR || minutes % HOUR !== 0) {
    return { error: "Corporate bookings are for whole hours, one hour or more." };
  }
  // In pesewas, so that 0.1 times 3 is 0.3.
  const total = (Math.round(window.hourly * 100) * (minutes / HOUR)) / 100;
  if (day.fullDay !== null && total > day.fullDay) {
    return { total: day.fullDay, unit: day.fullDay, source: "FULL_DAY" };
  }
  return { total, unit: window.hourly, source: "HOURLY" };
}

/** Whether the range is clear of other bookings, as the server counts them. */
function isClear(range: Range, maxBookings: number, busy: Range[]): boolean {
  return busy.filter((b) => b.start < range.end && b.end > range.start).length < maxBookings;
}

export type StartOption = { start: number; /** Most hours that fit from here. */ maxHours: number };

/** Every time a company can start, with how long it can stay from there. */
export function startOptions(windows: CorporateWindow[], busy: Range[], earliest: number): StartOption[] {
  return windows
    .flatMap((window) => {
      const { start: opens, end: closes } = windowRange(window);
      const options: StartOption[] = [];
      // A booking belongs to the day it starts on, so none starts after midnight.
      for (let start = opens; start + HOUR <= closes && start < DAY; start += START_STEP) {
        if (start < earliest) continue;
        let maxHours = 0;
        while (
          start + (maxHours + 1) * HOUR <= closes &&
          isClear({ start, end: start + (maxHours + 1) * HOUR }, window.maxBookings, busy)
        ) {
          maxHours++;
        }
        if (maxHours > 0) options.push({ start, maxHours });
      }
      return options;
    })
    .sort((a, b) => a.start - b.start);
}

/** The full day when it is offered and still completely open, else null. */
export function openFullDay({ windows, fullDay }: CorporateDay, busy: Range[], earliest: number): Range | null {
  const whole = wholeDay(windows);
  if (fullDay === null || !whole || whole.start < earliest) return null;
  const maxBookings = windows.length === 1 ? windows[0].maxBookings : 1;
  return isClear(whole, maxBookings, busy) ? whole : null;
}

export const hoursText = (hours: number) => `${hours} ${hours === 1 ? "hour" : "hours"}`;
