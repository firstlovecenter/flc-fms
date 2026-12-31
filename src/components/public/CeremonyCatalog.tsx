import Link from "next/link";
import { CalendarDays, ChevronRight, Heart, Users } from "lucide-react";
import { buttonVariants } from "@/components/ui/button-variants";
import ContactOfficeLink from "@/components/public/ContactOfficeLink";
import { ListingImage, listingCard, listingGrid } from "@/components/public/listing";
import { cn, formatCurrency } from "@/lib/utils";

type CeremonyVenue = {
  id: string;
  images: string[];
  price: number;
  description: string | null;
  facility: { id: string; name: string; capacity: number };
};

type AvailabilitySummary = {
  nextAvailableDate: string | null;
  availableDatesCount: number;
  datesChecked: number;
};

/** "2026-08-02" → "Sun, 2 Aug", whatever time zone the server runs in. */
function formatCeremonyDate(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GH", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

function Availability({ summary }: { summary?: AvailabilitySummary }) {
  if (!summary || summary.datesChecked === 0) return null;
  return (
    <p className="mt-3 flex items-center gap-2 text-sm font-medium text-stone-700">
      <CalendarDays className="h-4 w-4 shrink-0 text-red-600" aria-hidden />
      {summary.nextAvailableDate
        ? `Next open date: ${formatCeremonyDate(summary.nextAvailableDate)}`
        : "No open dates in the next few months"}
    </p>
  );
}

export default function CeremonyCatalog({
  type,
  configs,
  availability,
  officePhone,
  officeEmail,
}: {
  type: "WEDDING" | "NAMING";
  configs: CeremonyVenue[];
  availability: Record<string, AvailabilitySummary>;
  officePhone?: string;
  officeEmail?: string;
}) {
  return (
    <>
      <div className={listingGrid}>
        {configs.map((venue) => (
          <article key={venue.id} className={listingCard}>
            <ListingImage src={venue.images[0]} icon={Heart} />
            <h3 className="text-lg font-bold text-stone-900">{venue.facility.name}</h3>
            <div className="flex-1">
              {venue.description && (
                <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-stone-500">{venue.description}</p>
              )}
              <Availability summary={availability[venue.facility.id]} />
            </div>
            <div className="mt-4 flex items-center justify-between gap-3 border-t pt-4 text-sm">
              <span className="font-bold text-stone-900">{formatCurrency(venue.price)} <span className="font-normal text-stone-500">donation</span></span>
              <span className="flex items-center gap-1 text-stone-500">
                <Users className="h-4 w-4" aria-hidden />
                Up to {venue.facility.capacity.toLocaleString()}
              </span>
            </div>
            <Link
              href={`/guest/book?ceremonyType=${type}&facilityId=${venue.facility.id}`}
              className={cn(buttonVariants(), "mt-5 w-full")}
            >
              Book this venue <span className="sr-only">{venue.facility.name}</span>
              <ChevronRight className="h-4 w-4" aria-hidden />
            </Link>
          </article>
        ))}
      </div>
      <aside className="mt-10 rounded-2xl border border-stone-200 bg-white p-6">
        <h2 className="text-lg font-bold text-stone-900">You will need a donation code</h2>
        <p className="mt-2 text-sm text-stone-600">
          Ceremonies are held on ceremony Saturdays. Make your donation to our office first, and they will give you the code
          that completes your booking.
        </p>
        <ContactOfficeLink
          officePhone={officePhone}
          officeEmail={officeEmail}
          label="Contact our office"
          className="mt-4 inline-block font-semibold text-red-700 underline"
        />
      </aside>
    </>
  );
}
