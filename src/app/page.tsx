import Link from "next/link";
import { Building2, Heart, Layers, Package } from "lucide-react";
import { prisma } from "@/lib/db/prisma";
import PublicShell from "@/components/public/PublicShell";
import VisitorHero from "@/components/public/VisitorHero";
import CategoryCard from "@/components/public/CategoryCard";
import { getSiteSettings } from "@/actions/site-settings.actions";

// Photos and what is on offer come from live data; without this the page would
// be prerendered at build time and freeze.
export const dynamic = "force-dynamic";

/** The first photo of the first record that has one. */
function firstImage(rows: { images: string[] }[]) {
  return rows.find((row) => row.images.length > 0)?.images[0] ?? null;
}

export default async function PublicHomePage() {
  const [facilities, ceremonies, items, bundles, siteSettings] = await Promise.all([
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
          title="Host your gathering at First Love Center"
          subtitle={
            largest > 0
              ? `Halls for conferences, weddings, baby naming ceremonies and meetings, with room for up to ${largest.toLocaleString()} people.`
              : "Halls for conferences, weddings, baby naming ceremonies and meetings."
          }
        >
          <Link
            href="/guest/book"
            className="rounded-xl bg-red-700 px-6 py-3 font-semibold text-white hover:bg-red-800"
          >
            Book a venue
          </Link>
          <Link
            href="/catalog"
            className="rounded-xl bg-white px-6 py-3 font-semibold text-stone-900 hover:bg-stone-100"
          >
            See our venues
          </Link>
        </VisitorHero>
      }
    >
      <section aria-labelledby="campus-services-heading">
        <div className="mb-7">
          <p className="mb-3 text-sm font-semibold uppercase tracking-[0.18em] text-red-600">
            Your visit starts here
          </p>
          <h2 id="campus-services-heading" className="text-2xl font-bold tracking-tight sm:text-3xl">
            What are you planning?
          </h2>
          <p className="mt-1.5 text-sm text-stone-500">
            Send a request for a venue, or hire what you need for your day.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <CategoryCard
            title="Halls and venues"
            description="Spaces for conferences, meetings and gatherings of every size."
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
            title="Items to hire"
            description="Chairs, tables, canopies and sound equipment."
            icon={Package}
            href={items.length > 0 ? "/catalog?tab=items" : undefined}
            image={firstImage(items)}
            cta="See items"
          />
          <CategoryCard
            title="Packages"
            description="Everything for one kind of gathering, at one price."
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
