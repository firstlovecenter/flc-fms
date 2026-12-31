export const CAPACITY_RANGES = [
  { id: "small", label: "Fewer than 100", min: 0, max: 99 },
  { id: "medium", label: "100 to 500", min: 100, max: 500 },
  { id: "large", label: "501 to 1,500", min: 501, max: 1500 },
  { id: "xlarge", label: "More than 1,500", min: 1501, max: Infinity },
] as const;

export type VenueFilters = {
  search: string;
  category: string;
  capacity: string;
  /** A venue must have every one of these. */
  amenities: string[];
  /** Leaves out venues that are closed for maintenance. */
  openOnly: boolean;
};

export const EMPTY_VENUE_FILTERS: VenueFilters = {
  search: "",
  category: "",
  capacity: "",
  amenities: [],
  openOnly: false,
};

type FilterableVenue = {
  name: string;
  description: string | null;
  categories: string[];
  amenities: string[];
  capacity: number;
  underMaintenance: boolean;
};

export function filterVenues<T extends FilterableVenue>(venues: T[], filters: VenueFilters): T[] {
  const search = filters.search.trim().toLowerCase();
  const range = CAPACITY_RANGES.find(({ id }) => id === filters.capacity);

  return venues.filter((venue) => {
    if (search && !`${venue.name} ${venue.description ?? ""}`.toLowerCase().includes(search)) return false;
    if (filters.category && !venue.categories.includes(filters.category)) return false;
    if (range && (venue.capacity < range.min || venue.capacity > range.max)) return false;
    if (!filters.amenities.every((amenity) => venue.amenities.includes(amenity))) return false;
    return !(filters.openOnly && venue.underMaintenance);
  });
}

/** How many filters are set beside the search box. */
export function countVenueFilters({ category, capacity, amenities, openOnly }: VenueFilters) {
  return [category, capacity, amenities.length > 0, openOnly].filter(Boolean).length;
}

/** BIRTHDAY_PARTY → Birthday party */
export function eventCategoryLabel(category: string) {
  const words = category.toLowerCase().replaceAll("_", " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}
