import { isCorporateCategory } from "@/lib/corporate";

/**
 * How a booking gets air conditioning. Corporate prices include it; everyone
 * else asks for it and gives a cash donation at the Front Office.
 */
export type AcArrangement = "included" | "requested" | "none";

export function acArrangement(booking: { category: string; acRequested: boolean }): AcArrangement {
  if (isCorporateCategory(booking.category)) return "included";
  return booking.acRequested ? "requested" : "none";
}

/** What to store on Booking.acRequested, whatever the form sent. */
export function needsAc(category: string, requested: boolean): boolean {
  return isCorporateCategory(category) || requested;
}

/** Beside "Air conditioning" in a booking's facts. */
export const AC_FACT: Record<AcArrangement, string> = {
  included: "Included",
  requested: "Yes — cash donation at the Front Office",
  none: "No",
};

/** Under a booking's amount. */
export const AC_AMOUNT_NOTE: Record<AcArrangement, string> = {
  included: "Air conditioning included",
  requested: "Plus AC — cash donation at the Front Office",
  none: "No AC requested",
};
