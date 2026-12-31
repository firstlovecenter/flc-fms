import { z } from "zod";

/** The booking category for companies and other organisations, as stored on Booking.category. */
export const CORPORATE_CATEGORY = "CORPORATE";

export function isCorporateCategory(category: string | null | undefined): boolean {
  return category === CORPORATE_CATEGORY;
}

export const CORPORATE_EVENT_TYPES = [
  "Meeting",
  "Conference",
  "Training or workshop",
  "Annual general meeting",
  "Product launch",
  "Dinner or awards night",
  "Exhibition",
  "Other",
] as const;

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => value || undefined);

/** Who is booking and for what: stored on Booking.corporateDetails. */
export const CorporateDetailsSchema = z.object({
  organisationName: z.string().trim().min(2, "Organisation name is required").max(150),
  taxId: optionalText(30),
  contactName: z.string().trim().min(2, "Contact person is required").max(100),
  contactRole: optionalText(100),
  eventType: z.enum(CORPORATE_EVENT_TYPES, { errorMap: () => ({ message: "Choose the type of event" }) }),
  attendees: z.coerce
    .number({ invalid_type_error: "Enter how many people will attend" })
    .int("Enter a whole number of people")
    .min(1, "Enter how many people will attend")
    .max(100_000),
});

export type CorporateDetails = z.infer<typeof CorporateDetailsSchema>;

/** Reads what a booking stored; null when it is not a corporate booking. */
export function readCorporateDetails(stored: unknown): CorporateDetails | null {
  const parsed = CorporateDetailsSchema.safeParse(stored);
  return parsed.success ? parsed.data : null;
}

/** Why a new booking breaks the corporate rules, or null when it does not. */
export function corporateBookingError(
  booking: { category: string; corporateDetails?: CorporateDetails },
  facility: { capacity: number },
): string | null {
  const { category, corporateDetails } = booking;
  if (!isCorporateCategory(category)) {
    return corporateDetails ? "Organisation details can only be sent with a corporate booking." : null;
  }
  if (!corporateDetails) return "Tell us about your organisation to make a corporate booking.";
  if (corporateDetails.attendees > facility.capacity) {
    return `This venue holds up to ${facility.capacity.toLocaleString()} people. Please choose a larger venue or lower the number attending.`;
  }
  return null;
}

/** "Ama Mensah (Volta Ltd)" for messages to staff. */
export function bookerWithOrganisation(name: string, details?: CorporateDetails | null): string {
  return details ? `${name} (${details.organisationName})` : name;
}

/** Label and value pairs for the booking pages. */
export function corporateFacts(details: CorporateDetails): { label: string; value: string }[] {
  return [
    { label: "Organisation", value: details.organisationName },
    ...(details.taxId ? [{ label: "Tax ID (TIN)", value: details.taxId }] : []),
    {
      label: "Contact person",
      value: details.contactRole ? `${details.contactName}, ${details.contactRole}` : details.contactName,
    },
    { label: "Type of event", value: details.eventType },
    { label: "People attending", value: details.attendees.toLocaleString() },
  ];
}
