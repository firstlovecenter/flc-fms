"use client";

import GuestBookingForm from "@/components/public/GuestBookingForm";

type Facility = {
  id: string;
  name: string;
  description: string | null;
  capacity: number;
  requiresBookingTerms: boolean;
  requiresItemBookingTerms: boolean;
  acUsageFee: number;
  pricePerHour: unknown;
  amenities: string[];
  availableDays: number[];
};

export default function BookingForm({
  facilities,
  corporateVenues,
  defaultType,
  defaultFacilityId,
  currentUserRole,
  currentStaffEmail,
  ceremonyDays,
  isCeremonyBooking,
  defaultCategory,
  ceremonyFlatPrice,
  allowCeremony,
  allowPriceOverride,
}: {
  facilities: Facility[];
  corporateVenues?: Facility[];
  defaultType?: "corporate" | "regular";
  defaultFacilityId?: string;
  currentUserRole?: string;
  currentStaffEmail?: string;
  ceremonyDays?: string[];
  isCeremonyBooking?: boolean;
  defaultCategory?: string;
  ceremonyFlatPrice?: number;
  allowCeremony?: boolean;
  allowPriceOverride?: boolean;
}) {
  return (
    <GuestBookingForm
      facilities={facilities}
      corporateVenues={corporateVenues}
      defaultType={defaultType}
      defaultFacilityId={defaultFacilityId}
      mode="staff"
      currentUserRole={currentUserRole}
      currentStaffEmail={currentStaffEmail}
      ceremonyDays={ceremonyDays}
      isCeremonyBooking={isCeremonyBooking}
      defaultCategory={defaultCategory}
      ceremonyFlatPrice={ceremonyFlatPrice}
      allowCeremony={allowCeremony}
      allowPriceOverride={allowPriceOverride}
    />
  );
}
