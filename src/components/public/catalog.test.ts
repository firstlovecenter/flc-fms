import { describe, expect, it } from "vitest";
import { CATALOG_VIEWS, catalogViewFrom } from "./catalog-views";
import { EMPTY_VENUE_FILTERS, countVenueFilters, eventCategoryLabel, filterVenues } from "./venue-filters";

describe("catalogViewFrom", () => {
  it("opens each view from its own link", () => {
    for (const { id, href } of CATALOG_VIEWS) {
      const params = Object.fromEntries(new URL(href, "https://example.test").searchParams);
      expect(catalogViewFrom(params)).toBe(id);
    }
  });

  it("falls back to venues", () => {
    expect(catalogViewFrom({ tab: "venues" })).toBe("venues");
    expect(catalogViewFrom({ tab: "nonsense", vtype: "regular" })).toBe("venues");
  });
});

const venue = (name: string, rest = {}) => ({
  name,
  description: null,
  categories: ["WEDDING"],
  amenities: ["Parking", "Sound"],
  capacity: 100,
  underMaintenance: false,
  ...rest,
});

const venues = [
  venue("Main Hall", { capacity: 2000, description: "Seats a large crowd" }),
  venue("Chapel", { capacity: 99, categories: ["MEETING"], amenities: ["Sound"] }),
  venue("Annex", { underMaintenance: true }),
];

const names = (filters: Partial<typeof EMPTY_VENUE_FILTERS>) =>
  filterVenues(venues, { ...EMPTY_VENUE_FILTERS, ...filters }).map((v) => v.name);

describe("filterVenues", () => {
  it("shows everything until a filter is set", () => {
    expect(names({})).toEqual(["Main Hall", "Chapel", "Annex"]);
  });

  it("searches names and descriptions", () => {
    expect(names({ search: " LARGE " })).toEqual(["Main Hall"]);
  });

  it("keeps each size in one range", () => {
    expect(names({ capacity: "small" })).toEqual(["Chapel"]);
    expect(names({ capacity: "medium" })).toEqual(["Annex"]);
    expect(names({ capacity: "xlarge" })).toEqual(["Main Hall"]);
  });

  it("needs every chosen amenity", () => {
    expect(names({ amenities: ["Sound"] })).toHaveLength(3);
    expect(names({ amenities: ["Sound", "Parking"] })).toEqual(["Main Hall", "Annex"]);
  });

  it("combines filters and counts them", () => {
    expect(names({ category: "WEDDING", openOnly: true })).toEqual(["Main Hall"]);
    expect(countVenueFilters({ ...EMPTY_VENUE_FILTERS, search: "x", category: "WEDDING", openOnly: true })).toBe(2);
  });
});

it("writes event types as people say them", () => {
  expect(eventCategoryLabel("BIRTHDAY_PARTY")).toBe("Birthday party");
});
