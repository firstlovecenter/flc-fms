import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { cache } from "react";
import { ArrowLeft, Building2, CalendarDays, CheckCircle2, Clock, Users } from "lucide-react";
import { prisma } from "@/lib/db/prisma";
import PublicShell from "@/components/public/PublicShell";
import { buttonVariants } from "@/components/ui/button-variants";
import { isCorporateCategory } from "@/lib/corporate";
import { isCorporateBookingOpen } from "@/lib/corporate-venues";
import { getSiteSettings } from "@/actions/site-settings.actions";
import { cn, formatCurrency } from "@/lib/utils";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const cardClass = "rounded-2xl border bg-white p-6 shadow-sm";

const getVenue = cache((id: string) =>
  prisma.facility.findFirst({
    where: { id, isActive: true, deletedAt: null },
    select: {
      id: true,
      name: true,
      description: true,
      capacity: true,
      images: true,
      amenities: true,
      availableDays: true,
      availableFrom: true,
      availableTo: true,
      underMaintenance: true,
      maintenanceEndsAt: true,
      pricing: { where: { isActive: true }, select: { category: true, price: true, fullDayPrice: true } },
    },
  })
);

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const venue = await getVenue((await params).id);
  return venue ? { title: venue.name, description: venue.description ?? undefined } : {};
}

const dateFormat = new Intl.DateTimeFormat("en-GH", { dateStyle: "full", timeZone: "Africa/Accra" });
const timeFormat = new Intl.DateTimeFormat("en-GH", { timeStyle: "short", timeZone: "Africa/Accra" });

export default async function PublicFacilityDetailPage({ params }: Props) {
  const venue = await getVenue((await params).id);
  if (!venue) notFound();

  const now = new Date();
  const [taken, siteSettings, corporateOpen] = await Promise.all([
    prisma.booking.findMany({
      where: {
        facilityId: venue.id,
        deletedAt: null,
        status: { in: ["PENDING", "APPROVED"] },
        endTime: { gte: now },
      },
      orderBy: { startTime: "asc" },
      take: 4,
      select: { id: true, startTime: true, endTime: true, status: true },
    }),
    getSiteSettings(),
    isCorporateBookingOpen(),
  ]);

  const prices = venue.pricing
    .filter((p) => !isCorporateCategory(p.category))
    .map((p) => Number(p.price))
    .filter((price) => price > 0);
  const corporate = corporateOpen ? venue.pricing.find((p) => isCorporateCategory(p.category)) : undefined;
  const corporatePrice = Number(corporate?.price ?? 0);
  const priceFrom = prices.length > 0 ? Math.min(...prices) : null;
  const closed = venue.underMaintenance && !(venue.maintenanceEndsAt && venue.maintenanceEndsAt < now);
  const [cover, ...photos] = venue.images;

  return (
    <PublicShell
      current="venues"
      officePhone={siteSettings.officePhone || undefined}
      officeEmail={siteSettings.officeEmail || undefined}
      maxWidth="md"
      hero={
        <div className="relative overflow-hidden bg-stone-900 px-5 py-16 text-white">
          {cover && (
            <img
              src={cover}
              alt=""
              fetchPriority="high"
              className="absolute inset-0 h-full w-full object-cover opacity-35"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-black/75 via-black/60 to-black/80" aria-hidden />
          <div className="relative mx-auto max-w-[59rem]">
            <Link
              href="/catalog"
              className="mb-5 inline-flex min-h-6 items-center gap-2 text-sm text-white/90 hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden /> All venues
            </Link>
            <Building2 className="mb-4 h-10 w-10 text-red-400" aria-hidden />
            <h1 className="text-4xl font-bold text-white">{venue.name}</h1>
            {venue.description && <p className="mt-4 max-w-2xl text-white/90">{venue.description}</p>}
          </div>
        </div>
      }
    >
      <div className="grid gap-8 lg:grid-cols-3">
        <aside className={cn(cardClass, "h-fit lg:order-last")}>
          <p className="flex items-center gap-2 text-sm font-semibold text-stone-700">
            <Users className="h-4 w-4 text-red-600" aria-hidden />
            Up to {venue.capacity.toLocaleString()} people
          </p>
          <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-stone-700">
            <Clock className="h-4 w-4 text-red-600" aria-hidden />
            {venue.availableFrom} to {venue.availableTo}
          </p>
          <p className="mt-4 text-sm text-stone-500">{priceFrom === null ? "Donation" : "Donation from"}</p>
          <p className="mt-1 text-3xl font-bold text-red-600">
            {priceFrom === null ? "On request" : formatCurrency(priceFrom)}
          </p>
          {corporatePrice > 0 && (
            <p className="mt-4 border-t border-stone-200 pt-4 text-sm text-stone-600">
              Corporate events:{" "}
              <strong className="text-stone-900">{formatCurrency(corporatePrice)}</strong> donation per hour
              {corporate?.fullDayPrice ? (
                <>
                  , or <strong className="text-stone-900">{formatCurrency(Number(corporate.fullDayPrice))}</strong> for the full day
                </>
              ) : null}
              . Air conditioning included.
            </p>
          )}
          {closed ? (
            <p className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
              Closed for maintenance
              {venue.maintenanceEndsAt ? ` until ${dateFormat.format(venue.maintenanceEndsAt)}.` : "."}
            </p>
          ) : (
            <>
              <Link
                href={`/guest/book?type=${corporatePrice > 0 ? "corporate" : "regular"}&facilityId=${venue.id}`}
                className={cn(buttonVariants({ variant: "brand" }), "mt-5 w-full")}
              >
                {corporatePrice > 0 ? "Book for a corporate event" : "Book this venue"}
              </Link>
              {corporatePrice > 0 && (
                <Link
                  href={`/guest/book?type=regular&facilityId=${venue.id}`}
                  className={cn(buttonVariants({ variant: "outline" }), "mt-3 w-full")}
                >
                  Book for another event
                </Link>
              )}
            </>
          )}
          <p className="mt-3 text-xs text-stone-500">Our team reviews every request before it is confirmed.</p>
        </aside>

        <div className="space-y-6 lg:col-span-2">
          {photos.length > 0 && (
            <section aria-label="Photos" className="grid gap-3 sm:grid-cols-2">
              {photos.map((src, index) => (
                <img
                  key={src}
                  src={src}
                  alt={`${venue.name}, photo ${index + 2}`}
                  loading="lazy"
                  className="aspect-[4/3] w-full rounded-2xl object-cover"
                />
              ))}
            </section>
          )}

          {venue.amenities.length > 0 && (
            <section className={cardClass}>
              <h2 className="text-lg font-bold">What is included</h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {venue.amenities.map((amenity) => (
                  <li key={amenity} className="flex gap-3 text-stone-700">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-red-600" aria-hidden />
                    <span>{amenity}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className={cardClass}>
            <h2 className="text-lg font-bold">Days open</h2>
            <p className="mt-3 text-stone-700">
              {venue.availableDays.length === 7
                ? "Every day of the week"
                : DAYS.filter((_, day) => venue.availableDays.includes(day)).join(", ") || "Ask our office"}
            </p>
          </section>

          <section className={cardClass}>
            <h2 className="text-lg font-bold">Times already requested</h2>
            {taken.length === 0 ? (
              <p className="mt-3 text-stone-500">Nothing is booked yet.</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {taken.map((booking) => (
                  <li key={booking.id} className="rounded-xl border p-4">
                    <p className="flex items-center gap-2 font-semibold">
                      <CalendarDays className="h-4 w-4 shrink-0 text-red-600" aria-hidden />
                      {dateFormat.format(booking.startTime)}
                    </p>
                    <p className="mt-2 flex items-center gap-2 text-sm text-stone-500">
                      <Clock className="h-4 w-4 shrink-0" aria-hidden />
                      {timeFormat.format(booking.startTime)} to {timeFormat.format(booking.endTime)} ·{" "}
                      {booking.status === "APPROVED" ? "Booked" : "Awaiting review"}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </PublicShell>
  );
}
