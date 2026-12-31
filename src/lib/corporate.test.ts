import { describe, expect, it } from "vitest";
import {
  CorporateDetailsSchema,
  bookerWithOrganisation,
  corporateBookingError,
  corporateFacts,
  readCorporateDetails,
} from "./corporate";

const details = CorporateDetailsSchema.parse({
  organisationName: " Volta Trading Ltd ",
  taxId: "",
  contactName: "Ama Mensah",
  contactRole: "HR Manager",
  eventType: "Conference",
  attendees: "80",
});
const hall = { capacity: 100 };

describe("corporate details", () => {
  it("tidies what the form sends", () => {
    expect(details).toMatchObject({ organisationName: "Volta Trading Ltd", taxId: undefined, attendees: 80 });
  });

  it("needs a known event type and at least one person", () => {
    expect(CorporateDetailsSchema.safeParse({ ...details, eventType: "Party" }).success).toBe(false);
    expect(CorporateDetailsSchema.safeParse({ ...details, attendees: "" }).success).toBe(false);
    expect(CorporateDetailsSchema.safeParse({ ...details, attendees: "2.5" }).success).toBe(false);
  });

  it("reads stored details, and nothing else", () => {
    expect(readCorporateDetails(JSON.parse(JSON.stringify(details)))).toEqual(details);
    expect(readCorporateDetails(null)).toBeNull();
    expect(readCorporateDetails({ type: "wedding" })).toBeNull();
  });

  it("lists only what was given", () => {
    expect(corporateFacts(details).map((fact) => fact.label)).not.toContain("Tax ID (TIN)");
    expect(corporateFacts(details)).toContainEqual({ label: "Contact person", value: "Ama Mensah, HR Manager" });
    expect(bookerWithOrganisation("Ama", details)).toBe("Ama (Volta Trading Ltd)");
    expect(bookerWithOrganisation("Ama")).toBe("Ama");
  });
});

describe("corporateBookingError", () => {
  it("accepts a corporate booking that fits, and an ordinary one", () => {
    expect(corporateBookingError({ category: "CORPORATE", corporateDetails: details }, hall)).toBeNull();
    expect(corporateBookingError({ category: "GENERAL" }, hall)).toBeNull();
  });

  it("refuses corporate without an organisation, and an organisation at regular prices", () => {
    expect(corporateBookingError({ category: "CORPORATE" }, hall)).toMatch(/organisation/);
    expect(corporateBookingError({ category: "GENERAL", corporateDetails: details }, hall)).toMatch(/corporate/);
  });

  it("refuses more people than the venue holds", () => {
    expect(corporateBookingError({ category: "CORPORATE", corporateDetails: details }, { capacity: 79 })).toMatch(/79/);
  });
});
