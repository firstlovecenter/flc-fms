import Link from "next/link";
import { Briefcase, ChevronRight, Users } from "lucide-react";
import { buttonVariants } from "@/components/ui/button-variants";
import ContactOfficeLink from "@/components/public/ContactOfficeLink";
import { ListingImage, listingCard, listingGrid } from "@/components/public/listing";
import { cn, formatCurrency } from "@/lib/utils";

type CorporateVenue = {
  id: string;
  name: string;
  description: string | null;
  capacity: number;
  images: string[];
  amenities: string[];
  underMaintenance: boolean;
  /** For one hour; null until staff set it. */
  price: number | null;
  fullDayPrice: number | null;
};

export default function CorporateCatalog({
  venues,
  officePhone,
  officeEmail,
}: {
  venues: CorporateVenue[];
  officePhone?: string;
  officeEmail?: string;
}) {
  const officeHref = officePhone ? `tel:${officePhone}` : officeEmail ? `mailto:${officeEmail}` : null;

  return (
    <>
      <div className={listingGrid}>
        {venues.map((venue) => {
          const bookable = venue.price !== null && !venue.underMaintenance;
          return (
            <article key={venue.id} className={listingCard}>
              <ListingImage src={venue.images[0]} icon={Briefcase}>
                {venue.underMaintenance && (
                  <span className="absolute right-3 top-3 rounded-full bg-stone-950/90 px-3 py-1 text-xs font-semibold text-white">
                    Closed for maintenance
                  </span>
                )}
              </ListingImage>
              <h3 className="text-lg font-bold text-stone-900">{venue.name}</h3>
              <div className="flex-1">
                {venue.description && (
                  <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-stone-500">{venue.description}</p>
                )}
                {venue.amenities.length > 0 && (
                  <p className="mt-3 line-clamp-2 text-sm text-stone-700">{venue.amenities.join(" · ")}</p>
                )}
              </div>
              <div className="mt-4 flex items-center justify-between gap-3 border-t pt-4 text-sm">
                <span className="font-bold text-stone-900">
                  {venue.price === null ? (
                    "Donation on request"
                  ) : (
                    <>
                      {formatCurrency(venue.price)}
                      <span className="font-normal text-stone-500"> per hour</span>
                      {venue.fullDayPrice !== null && (
                        <span className="block text-xs font-normal text-stone-500">
                          {formatCurrency(venue.fullDayPrice)} for the full day
                        </span>
                      )}
                    </>
                  )}
                </span>
                <span className="flex shrink-0 items-center gap-1 text-stone-500">
                  <Users className="h-4 w-4" aria-hidden />
                  Up to {venue.capacity.toLocaleString()}
                </span>
              </div>
              {bookable ? (
                <Link
                  href={`/guest/book?type=corporate&facilityId=${venue.id}`}
                  className={cn(buttonVariants(), "mt-5 w-full")}
                >
                  Book this venue <span className="sr-only">{venue.name}</span>
                  <ChevronRight className="h-4 w-4" aria-hidden />
                </Link>
              ) : (
                // Not the venue page: its booking button is for regular events, at regular prices.
                officeHref && (
                  <a href={officeHref} className={cn(buttonVariants({ variant: "outline" }), "mt-5 w-full")}>
                    Ask our office <span className="sr-only">about {venue.name}</span>
                  </a>
                )
              )}
            </article>
          );
        })}
      </div>
      <aside className="mt-10 rounded-2xl border border-stone-200 bg-white p-6">
        <h2 className="text-lg font-bold text-stone-900">Planning something larger?</h2>
        <p className="mt-2 text-sm text-stone-600">
          For several venues, more than one day, or a venue without a listed donation, talk to our office and we will
          work it out with you.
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
