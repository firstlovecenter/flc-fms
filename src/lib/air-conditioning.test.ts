import { describe, expect, it } from "vitest";
import { acArrangement, needsAc } from "./air-conditioning";

describe("air conditioning", () => {
  it("is always part of a corporate booking", () => {
    expect(needsAc("CORPORATE", false)).toBe(true);
    expect(acArrangement({ category: "CORPORATE", acRequested: false })).toBe("included");
  });

  it("follows the booker's answer on every other booking", () => {
    expect(needsAc("GENERAL", false)).toBe(false);
    expect(needsAc("GENERAL", true)).toBe(true);
    expect(acArrangement({ category: "GENERAL", acRequested: true })).toBe("requested");
    expect(acArrangement({ category: "WEDDING", acRequested: false })).toBe("none");
  });
});
