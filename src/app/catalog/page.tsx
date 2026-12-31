import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Building2 } from "lucide-react";
import { prisma } from "@/lib/db/prisma";
import PublicShell from "@/components/public/PublicShell";
import VisitorHero from "@/components/public/VisitorHero";
import FacilityCatalogClient from "@/components/public/FacilityCatalogClient";
import CorporateCatalog from "@/components/public/CorporateCatalog";
import CeremonyCatalog from "@/components/public/CeremonyCatalog";
import ItemsCatalogClient from "@/components/public/ItemsCatalogClient";
import CatalogTabs from "@/components/public/CatalogTabs";
import { ListingEmpty } from "@/components/public/listing";
import { catalogViewFrom, type CatalogView } from "@/components/public/catalog-views";
import { getCeremonyVenueConfigs } from "@/actions/ceremony-venue.actions";
import { getCeremonyVenueAvailabilitySummaries } from "@/actions/availability.actions";
import { isCorporateCategory } from "@/lib/corporate";
import { getCorporateListing } from "@/lib/corporate-venues";
import { getSiteSettings } from "@/actions/site-settings.actions";

export const metadata: Metadata = {
  title: "Venues, items and packages",
  description: "Halls, ceremony venues, items and packages available at First Love Center.",
};

const COPY: Record<CatalogView, { title: string; subtitle: string; heading: string; hint: string; one: string; many: string }> = {
  corporate: {
    title: "Host your corporate event",
    subtitle: "Venues for company meetings, conferences, training, launches and dinners. Pick one, choose a time and send your request.",
    heading: "Corporate venues",
    hint: "Donations are per hour or for the full day, with air conditioning included.",
    one: "venue",
    many: "venues",
  },
  venues: {
    title: "Choose your venue",
    subtitle: "Halls for conferences, meetings and gatherings. Pick one to see its details, then send your request.",
    heading: "Available venues",
    hint: "Select a venue to see its photos, amenities and hours.",
    one: "venue",
    many: "venues",
  },
  wedding: {
    title: "Plan your wedding with us",
    subtitle: "Venues set aside for wedding ceremonies on ceremony Saturdays, with their next open dates.",
    heading: "Wedding venues",
    hint: "Donations are for the ceremony.",
    one: "venue",
    many: "venues",
  },
  naming: {
    title: "Plan a baby naming ceremony",
    subtitle: "Venues set aside for baby naming ceremonies on ceremony Saturdays, with their next open dates.",
    heading: "Baby naming ceremony venues",
    hint: "Donations are for the ceremony.",
    one: "venue",
    many: "venues",
  },
  items: {
    title: "Borrow what you need",
    subtitle: "Chairs, tables, canopies and sound. Add only what your gathering needs, then send one request.",
    heading: "Items to borrow",
    hint: "Add items to your selection to request them together.",
    one: "item",
    many: "items",
  },
  packages: {
    title: "Choose a package",
    subtitle: "Everything for one kind of gathering, put together for you for one donation.",
    heading: "Available packages",
    hint: "Open a package to see what is included.",
    one: "package",
    many: "packages",
  },
};

async function loadVenues() {
  const rows = await prisma.facility.findMany({
    where: { isActive: true, deletedAt: null },
    select: {
      id: true,
      name: true,
      description: true,
      underMaintenance: true,
      maintenanceEndsAt: true,
      capacity: true,
      amenities: true,
      images: true,
      pricing: { select: { category: true, price: true }, where: { isActive: true } },
    },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });

  const now = new Date();
  return rows
    .map(({ pricing, maintenanceEndsAt, underMaintenance, ...venue }) => {
      // Corporate prices have their own listing; here they would look like everyone's price.
      const prices = pricing
        .filter((p) => !isCorporateCategory(p.category))
        .map((p) => Number(p.price))
        .filter((price) => price > 0);
      return {
        ...venue,
        // Maintenance whose end date has passed no longer closes the venue.
        underMaintenance: underMaintenance && !(maintenanceEndsAt && maintenanceEndsAt < now),
        maintenanceEndsAt: maintenanceEndsAt?.toISOString() ?? null,
        priceFrom: prices.length > 0 ? Math.min(...prices) : null,
        categories: pricing.map((p) => p.category as string),
      };
    })
    .sort((a, b) => Number(a.underMaintenance) - Number(b.underMaintenance));
}

async function loadItems() {
  const rows = await prisma.bookableItem.findMany({
    where: { isActive: true, isPublic: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
  return rows.map((item) => ({ ...item, pricePerUnit: item.pricePerUnit.toString() }));
}

async function loadBundles() {
  const rows = await prisma.bookableBundle.findMany({
    where: { isActive: true },
    include: { components: { include: { item: true } } },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
  return rows.map((bundle) => ({
    ...bundle,
    price: bundle.price.toString(),
    components: bundle.components.map((component) => ({
      ...component,
      item: { ...component.item, pricePerUnit: component.item.pricePerUnit.toString() },
    })),
  }));
}

/** The chosen listing and how many entries it holds. */
async function loadListing(
  view: CatalogView,
  office: { officePhone?: string; officeEmail?: string }
): Promise<{ count: number; listing: ReactNode }> {
  switch (view) {
    case "corporate": {
      const venues = await getCorporateListing();
      return { count: venues.length, listing: <CorporateCatalog venues={venues} {...office} /> };
    }
    case "venues": {
      const venues = await loadVenues();
      return { count: venues.length, listing: <FacilityCatalogClient facilities={venues} /> };
    }
    case "wedding":
    case "naming": {
      const type = view === "wedding" ? "WEDDING" : "NAMING";
      const [configs, availability] = await Promise.all([
        getCeremonyVenueConfigs(type),
        getCeremonyVenueAvailabilitySummaries(type),
      ]);
      const venues = configs.map(({ id, images, price, description, facility }) => ({
        id,
        images,
        description,
        facility,
        price: Number(price),
      }));
      return {
        count: venues.length,
        listing: (
          <CeremonyCatalog type={type} configs={venues} availability={availability} {...office} />
        ),
      };
    }
    case "items": {
      const items = await loadItems();
      return { count: items.length, listing: <ItemsCatalogClient mode="items" items={items} bundles={[]} /> };
    }
    case "packages": {
      const bundles = await loadBundles();
      return {
        count: bundles.length,
        listing: <ItemsCatalogClient mode="packages" items={[]} bundles={bundles} />,
      };
    }
  }
}

export default async function CatalogPage(props: {
  searchParams: Promise<{ tab?: string; vtype?: string }>;
}) {
  const view = catalogViewFrom(await props.searchParams);
  const copy = COPY[view];
  const siteSettings = await getSiteSettings();
  const office = {
    officePhone: siteSettings.officePhone || undefined,
    officeEmail: siteSettings.officeEmail || undefined,
  };
  const { count, listing } = await loadListing(view, office);

  return (
    <PublicShell
      current={view === "items" || view === "packages" ? "items" : "venues"}
      {...office}
      hero={
        <VisitorHero
          eyebrow={
            <>
              <Building2 aria-hidden />
              First Love Center
            </>
          }
          title={copy.title}
          subtitle={copy.subtitle}
        />
      }
    >
      <CatalogTabs active={view} />
      <div className="mb-7 flex items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">{copy.heading}</h2>
          <p className="mt-1 text-sm text-stone-500">{copy.hint}</p>
        </div>
        {count > 0 && (
          <span className="shrink-0 text-sm text-stone-500">
            {count} {count === 1 ? copy.one : copy.many}
          </span>
        )}
      </div>
      {count > 0 ? (
        listing
      ) : (
        <ListingEmpty title={`No ${copy.many} are listed right now.`}>
          Please check back, or contact our office.
        </ListingEmpty>
      )}
    </PublicShell>
  );
}
