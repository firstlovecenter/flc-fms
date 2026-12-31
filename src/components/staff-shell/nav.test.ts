import { describe, expect, it } from "vitest";
import { isNavItemActive, navSectionFor, staffNavSections } from "./nav";

const hrefs = (...args: Parameters<typeof staffNavSections>) =>
  staffNavSections(...args).flatMap((section) => section.items.map((item) => item.href));

describe("staffNavSections", () => {
  it("shows a super admin the whole menu", () => {
    expect(hrefs("SUPER_ADMIN", undefined)).toEqual(
      expect.arrayContaining(["/dashboard", "/bookings", "/transactions", "/users", "/audit"])
    );
  });

  it("leaves out what a person has no permission for", () => {
    const shown = hrefs("STAFF", { "bookings:view": true } as Parameters<typeof staffNavSections>[1]);
    expect(shown).toContain("/bookings");
    expect(shown).not.toContain("/transactions");
    expect(shown).not.toContain("/audit");
  });

  it("drops sections with nothing in them", () => {
    expect(staffNavSections("STAFF", undefined).every((section) => section.items.length > 0)).toBe(true);
  });

  it("finds pages by other words and turns up inner pages", () => {
    expect(hrefs("SUPER_ADMIN", undefined, "  Repairs ")).toContain("/maintenance");
    expect(hrefs("SUPER_ADMIN", undefined, "clergy")).toEqual(["/ceremony-codes/officiants"]);
    expect(hrefs("SUPER_ADMIN", undefined)).not.toContain("/ceremony-codes/officiants");
  });

  it("does not let a search reveal what the person may not open", () => {
    expect(hrefs("STAFF", undefined, "clergy")).toEqual([]);
  });
});

describe("the current page", () => {
  it("marks only the closest menu entry", () => {
    expect(isNavItemActive("/bookings/abc", "/bookings")).toBe(true);
    expect(isNavItemActive("/bookings/content", "/bookings/content")).toBe(true);
    expect(isNavItemActive("/bookings/content", "/bookings")).toBe(false);
  });

  it("does not match a path that only starts with the same letters", () => {
    expect(isNavItemActive("/staffing", "/staff")).toBe(false);
  });

  it("names the page's section", () => {
    expect(navSectionFor("/audit")).toBe("Administration");
    expect(navSectionFor("/catalog")).toBeNull();
  });
});
