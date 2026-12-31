"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Building2, ChevronRight, SlidersHorizontal, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { NativeSelect } from "@/components/ui/native-select";
import { ListingEmpty, ListingImage, listingCard, listingGrid } from "@/components/public/listing";
import {
  CAPACITY_RANGES,
  EMPTY_VENUE_FILTERS,
  countVenueFilters,
  eventCategoryLabel,
  filterVenues,
  type VenueFilters,
} from "@/components/public/venue-filters";
import { cn, formatCurrency } from "@/lib/utils";

type Venue = {
  id: string;
  name: string;
  description: string | null;
  underMaintenance: boolean;
  maintenanceEndsAt: string | null;
  capacity: number;
  /** The lowest price on its list; null when none is set. */
  priceFrom: number | null;
  amenities: string[];
  images: string[];
  categories: string[];
};

const labelClass = "text-sm font-medium text-stone-700";
const checkboxClass = "inline-flex min-h-6 items-center gap-2 text-sm text-stone-700";

const unique = (values: string[]) => [...new Set(values)].sort((a, b) => a.localeCompare(b));

export default function FacilityCatalogClient({ facilities }: { facilities: Venue[] }) {
  const [filters, setFilters] = useState<VenueFilters>(EMPTY_VENUE_FILTERS);
  const [open, setOpen] = useState(false);

  const categories = useMemo(() => unique(facilities.flatMap((f) => f.categories)), [facilities]);
  const amenities = useMemo(() => unique(facilities.flatMap((f) => f.amenities)), [facilities]);
  const visible = useMemo(() => filterVenues(facilities, filters), [facilities, filters]);
  const activeCount = countVenueFilters(filters);

  const set = (patch: Partial<VenueFilters>) => setFilters((current) => ({ ...current, ...patch }));
  const toggleAmenity = (amenity: string) =>
    set({
      amenities: filters.amenities.includes(amenity)
        ? filters.amenities.filter((chosen) => chosen !== amenity)
        : [...filters.amenities, amenity],
    });
  const clear = () => setFilters(EMPTY_VENUE_FILTERS);

  return (
    <>
      <div className="mb-6">
        <label htmlFor="venue-search" className={labelClass}>
          Search venues
        </label>
        <div className="mt-2 flex gap-2">
          <input
            id="venue-search"
            type="search"
            value={filters.search}
            onChange={(event) => set({ search: event.target.value })}
            placeholder="Search by name or description"
            className="min-w-0 flex-1 rounded-xl border border-stone-300 bg-white px-4 py-3 outline-none focus-visible:border-red-500 focus-visible:ring-2 focus-visible:ring-red-500/30"
          />
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-controls="venue-filters"
            className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 text-sm font-medium text-amber-950 hover:bg-amber-100"
          >
            <SlidersHorizontal className="size-4" aria-hidden />
            <span className="sr-only sm:not-sr-only">Filters</span>
            {activeCount > 0 && <span>({activeCount})</span>}
          </button>
        </div>

        {open && (
          <div id="venue-filters" className="mt-3 rounded-2xl border border-stone-200 bg-white p-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="venue-category" className={labelClass}>
                  Type of event
                </label>
                <NativeSelect
                  id="venue-category"
                  className="mt-1.5 w-full"
                  value={filters.category}
                  onChange={(event) => set({ category: event.target.value })}
                >
                  <option value="">Any event</option>
                  {categories.map((category) => (
                    <option key={category} value={category}>
                      {eventCategoryLabel(category)}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div>
                <label htmlFor="venue-capacity" className={labelClass}>
                  Room for
                </label>
                <NativeSelect
                  id="venue-capacity"
                  className="mt-1.5 w-full"
                  value={filters.capacity}
                  onChange={(event) => set({ capacity: event.target.value })}
                >
                  <option value="">Any number</option>
                  {CAPACITY_RANGES.map(({ id, label }) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            </div>
            {amenities.length > 0 && (
              <fieldset className="mt-4">
                <legend className={labelClass}>Must have</legend>
                <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
                  {amenities.map((amenity) => (
                    <label key={amenity} className={checkboxClass}>
                      <input
                        type="checkbox"
                        className="size-4 accent-red-700"
                        checked={filters.amenities.includes(amenity)}
                        onChange={() => toggleAmenity(amenity)}
                      />
                      {amenity}
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <label className={checkboxClass}>
                <input
                  type="checkbox"
                  className="size-4 accent-red-700"
                  checked={filters.openOnly}
                  onChange={(event) => set({ openOnly: event.target.checked })}
                />
                Hide venues under maintenance
              </label>
              {activeCount > 0 && (
                <Button type="button" variant="outline" size="sm" onClick={clear}>
                  Clear filters
                </Button>
              )}
            </div>
          </div>
        )}

        <p role="status" className="mt-2 text-sm text-stone-500">
          {visible.length} of {facilities.length} venues
        </p>
      </div>

      {visible.length === 0 ? (
        <ListingEmpty
          title="No venues match your search."
          action={
            <Button type="button" variant="outline" onClick={clear}>
              Clear search
            </Button>
          }
        />
      ) : (
        <div className={listingGrid}>
          {visible.map((venue) => (
            <article key={venue.id} className={listingCard}>
              <ListingImage src={venue.images[0]} icon={Building2}>
                {venue.underMaintenance && (
                  <span className="absolute right-3 top-3 rounded-full bg-stone-950/90 px-3 py-1 text-xs font-semibold text-white">
                    {venue.maintenanceEndsAt
                      ? `Closed until ${new Date(venue.maintenanceEndsAt).toLocaleDateString("en-GH", {
                          day: "numeric",
                          month: "short",
                          timeZone: "Africa/Accra",
                        })}`
                      : "Closed for maintenance"}
                  </span>
                )}
              </ListingImage>
              <h3 className="text-lg font-bold text-stone-900">{venue.name}</h3>
              <p className="mt-2 line-clamp-3 flex-1 text-sm leading-relaxed text-stone-500">
                {venue.description}
              </p>
              <div className="mt-4 flex items-center justify-between gap-3 border-t pt-4 text-sm">
                <span className="font-bold text-stone-900">
                  {venue.priceFrom === null ? "Donation on request" : `Donation from ${formatCurrency(venue.priceFrom)}`}
                </span>
                <span className="flex items-center gap-1 text-stone-500">
                  <Users className="h-4 w-4" aria-hidden />
                  Up to {venue.capacity.toLocaleString()}
                </span>
              </div>
              <Link
                href={`/catalog/facilities/${venue.id}`}
                className={cn(buttonVariants(), "mt-5 w-full")}
              >
                View venue <span className="sr-only">{venue.name}</span>
                <ChevronRight className="h-4 w-4" aria-hidden />
              </Link>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
