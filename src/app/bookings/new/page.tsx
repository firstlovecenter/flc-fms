import { requirePerm } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import BookingForm from "@/components/bookings/BookingForm";
import { getCeremonyDays, getCeremonyFacilityIds } from "@/actions/ceremony-venue.actions";
import { getCorporateBookableVenues } from "@/lib/corporate-venues";
import { redirect } from "next/navigation";
import PageHeader from "@/components/layout/PageHeader";

export default async function NewBookingPage(
  props: {
    searchParams: Promise<{ facilityId?: string; type?: string }>;
  }
) {
  const searchParams = await props.searchParams;
  const session = await requirePerm("bookings:create");

  const bookingType = searchParams.type ?? "regular";
  const isCeremony  = bookingType === "wedding" || bookingType === "naming";
  const canBookCeremonies =
    Boolean(session.authContext?.permissions["ceremony:manage"]) || session.role === "SUPER_ADMIN";
  const canOverridePricing =
    Boolean(session.authContext?.permissions["bookings:auto_approve"]) ||
    session.role === "SUPER_ADMIN" || session.role === "FACILITY_MANAGER";

  if (isCeremony && !canBookCeremonies) {
    redirect("/bookings/new");
  }

  const ceremonyType = bookingType === "wedding" ? "WEDDING" : bookingType === "naming" ? "NAMING" : null;

  const [ceremonyDays, facilitiesRaw, ceremonyFacilityIds, corporateVenues] = await Promise.all([
    getCeremonyDays(),
    prisma.facility.findMany({
      where: { isActive: true, underMaintenance: false },
      select: {
        id: true,
        name: true,
        description: true,
        capacity: true,
        requiresBookingTerms: true,
        requiresItemBookingTerms: true,
        acUsageFee: true,
        amenities: true,
        availableDays: true,
        pricing: {
          where: { isActive: true },
          select: { price: true },
          orderBy: { price: "asc" },
          take: 1,
        },
      },
      orderBy: { name: "asc" },
    }),
    ceremonyType ? getCeremonyFacilityIds(ceremonyType) : Promise.resolve(null),
    getCorporateBookableVenues(),
  ]);

  let facilitiesFiltered = facilitiesRaw;
  if (ceremonyType && ceremonyFacilityIds) {
    facilitiesFiltered = facilitiesRaw.filter((f) => ceremonyFacilityIds.includes(f.id));
  }

  const serialized = facilitiesFiltered.map((f) => ({
    id: f.id,
    name: f.name,
    description: f.description,
    capacity: f.capacity,
    requiresBookingTerms: f.requiresBookingTerms,
    requiresItemBookingTerms: f.requiresItemBookingTerms,
    acUsageFee: Number(f.acUsageFee),
    pricePerHour: (f.pricing[0]?.price ?? 0).toString(),
    amenities: f.amenities,
    availableDays: f.availableDays,
  }));

  const titles: Record<string, { title: string; subtitle: string }> = {
    corporate: { title: "New Corporate Booking", subtitle: "Book a venue for a company or other organisation." },
    regular: { title: "New Booking",          subtitle: "Schedule a facility for staff use." },
    wedding: { title: "New Wedding Booking",  subtitle: "Book a ceremony venue for a wedding directly." },
    naming:  { title: "New Baby Naming Ceremony",   subtitle: "Book a ceremony venue for a baby naming ceremony directly." },
  };
  const { title, subtitle } = titles[bookingType] ?? titles.regular;

  return (
    <div className="w-full max-w-6xl space-y-6">
      <PageHeader
        back={{ href: "/bookings", label: "Bookings" }}
        title={title}
        description={subtitle}
      />
      <BookingForm
        facilities={serialized}
        corporateVenues={corporateVenues}
        defaultType={bookingType === "corporate" ? "corporate" : "regular"}
        defaultFacilityId={searchParams.facilityId}
        currentUserRole={session.role}
        currentStaffEmail={session.email}
        ceremonyDays={ceremonyDays}
        isCeremonyBooking={isCeremony}
        defaultCategory={ceremonyType ?? undefined}
        allowCeremony={canBookCeremonies}
        allowPriceOverride={canOverridePricing}
      />
    </div>
  );
}
