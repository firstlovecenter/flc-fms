import Link from "next/link";
import { ArrowRight, Building2, Heart, Layers, Package } from "lucide-react";
import { prisma } from "@/lib/db/prisma";
import PublicShell from "@/components/public/PublicShell";
import VisitorHero from "@/components/public/VisitorHero";
import CategoryCard from "@/components/public/CategoryCard";
import { getCorporateListing } from "@/lib/corporate-venues";
import { CORPORATE_EVENT_TYPES } from "@/lib/corporate";
import { formatCurrency } from "@/lib/utils";
import { getSiteSettings } from "@/actions/site-settings.actions";

// Photos and what is on offer come from live data; without this the page would
// be prerendered at build time and freeze.
export const dynamic = "force-dynamic";

/** The first photo of the first record that has one. */
function firstImage(rows: { images: string[] }[]) {
  return rows.find((row) => row.images.length > 0)?.images[0] ?? null;
}

export default async function PublicHomePage() {
  const [corporate, facilities, ceremonies, items, bundles, siteSettings] = await Promise.all([
    getCorporateListing(),
    prisma.facility.findMany({
      where: { isActive: true, deletedAt: null },
      select: { capacity: true, images: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    prisma.ceremonyVenueConfig.findMany({
      where: { isActive: true, facility: { isActive: true, deletedAt: null } },
      select: { type: true, images: true },
      orderBy: [{ type: "asc" }, { sortOrder: "asc" }],
    }),
    prisma.bookableItem.findMany({
      where: { isActive: true, isPublic: true },
      select: { images: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    prisma.bookableBundle.findMany({
      where: { isActive: true },
      select: { images: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    getSiteSettings(),
  ]);

  const ceremonyView = ceremonies.some((c) => c.type === "WEDDING") ? "wedding" : "naming";
  const corporatePrices = corporate.flatMap((venue) => venue.price ?? []);
  const corporateFrom = corporatePrices.length > 0 ? Math.min(...corporatePrices) : null;
  const corporateImage = firstImage(corporate);
  const largest = Math.max(0, ...facilities.map((f) => f.capacity));

  return (
    <PublicShell
      current="home"
      officePhone={siteSettings.officePhone || undefined}
      officeEmail={siteSettings.officeEmail || undefined}
      hero={
        <VisitorHero
          image="/left-split-bg.jpg"
          focalPoint="50% 42%"
          title="Host your next corporate event at First Love Center"
          subtitle={
            largest > 0
              ? `Venues for company meetings, conferences, training and launches, with room for up to ${largest.toLocaleString()} people.`
              : "Venues for company meetings, conferences, training and launches."
          }
        >
          <Link
            href="/guest/book?type=corporate"
            className="rounded-xl bg-red-700 px-6 py-3 font-semibold text-white hover:bg-red-800"
          >
            Book a corporate event
          </Link>
          <Link
            href="/catalog?vtype=corporate"
            className="rounded-xl bg-white px-6 py-3 font-semibold text-stone-900 hover:bg-stone-100"
          >
            See our venues
          </Link>
        </VisitorHero>
      }
    >
      {corporate.length > 0 && (
        <section
          aria-labelledby="corporate-heading"
          className="mb-12 grid overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-sm sm:mb-16 lg:grid-cols-2"
        >
          <div className="flex min-h-56 items-center justify-center bg-gradient-to-br from-stone-100 to-stone-200 lg:order-last">
            {corporateImage ? (
              <img src={corporateImage} alt="" className="h-56 w-full object-cover sm:h-72 lg:h-full" />
            ) : (
              <Building2 className="h-16 w-16 text-stone-400" aria-hidden />
            )}
          </div>
          <div className="p-6 sm:p-10">
            <p className="mb-3 text-sm font-semibold uppercase tracking-[0.18em] text-red-600">
              For companies and organisations
            </p>
            <h2 id="corporate-heading" className="text-2xl font-bold tracking-tight sm:text-3xl">
              Corporate events
            </h2>
            <p className="mt-3 text-stone-600">
              Choose a venue and a time, tell us about your organisation, and our team confirms by email.
            </p>
            <ul className="mt-5 flex flex-wrap gap-2">
              {CORPORATE_EVENT_TYPES.filter((type) => type !== "Other").map((type) => (
                <li key={type} className="rounded-full bg-stone-100 px-3 py-1.5 text-sm text-stone-700">
                  {type}
                </li>
              ))}
            </ul>
            {corporateFrom !== null && (
              <p className="mt-6 text-sm text-stone-500">
                Donations from <strong className="text-lg text-stone-900">{formatCurrency(corporateFrom)}</strong> for one time slot, air conditioning included
              </p>
            )}
            <Link
              href="/catalog?vtype=corporate"
              className="mt-6 inline-flex items-center gap-2 font-semibold text-red-700 underline"
            >
              See corporate venues and donations
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </section>
      )}

      <section aria-labelledby="campus-services-heading">
        <div className="mb-7">
          <h2 id="campus-services-heading" className="text-2xl font-bold tracking-tight sm:text-3xl">
            Planning something else?
          </h2>
          <p className="mt-1.5 text-sm text-stone-500">
            Venues for every other gathering, and what you need for your day.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <CategoryCard
            title="Halls and venues"
            description="Spaces for personal, community and group events of every size."
            icon={Building2}
            href={facilities.length > 0 ? "/catalog" : undefined}
            image={firstImage(facilities)}
            cta="See venues"
          />
          <CategoryCard
            title="Weddings and baby naming ceremonies"
            description="Venues set aside for ceremonies, with their open dates."
            icon={Heart}
            href={ceremonies.length > 0 ? `/catalog?vtype=${ceremonyView}` : undefined}
            image={firstImage(ceremonies)}
            cta="See ceremony venues"
          />
          <CategoryCard
            title="Items to borrow"
            description="Chairs, tables, canopies and sound equipment."
            icon={Package}
            href={items.length > 0 ? "/catalog?tab=items" : undefined}
            image={firstImage(items)}
            cta="See items"
          />
          <CategoryCard
            title="Packages"
            description="Everything for one kind of gathering, for one donation."
            icon={Layers}
            href={bundles.length > 0 ? "/catalog?tab=packages" : undefined}
            image={firstImage(bundles)}
            cta="See packages"
          />
        </div>
      </section>

      <section className="mt-10 grid gap-6 sm:mt-14 sm:grid-cols-2" aria-label="Continue your visit">
        <div className="rounded-2xl border border-stone-200 bg-white p-6">
          <h2 className="text-lg font-bold">Already booked with us?</h2>
          <p className="mt-2 text-sm text-stone-600">
            On the day, find your booking with your phone number and ask to be checked in.
          </p>
          <Link href="/guest/checkin" className="mt-4 inline-block font-semibold text-red-700 underline">
            Check in
          </Link>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-6">
          <h2 className="text-lg font-bold">Booking more than once?</h2>
          <p className="mt-2 text-sm text-stone-600">
            Create an account to keep your bookings and their progress in one place.
          </p>
          <Link href="/patron/register" className="mt-4 inline-block font-semibold text-red-700 underline">
            Create an account
          </Link>
        </div>
      </section>
    </PublicShell>
  );
}
