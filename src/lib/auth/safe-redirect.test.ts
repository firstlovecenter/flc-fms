import { expect, it } from "vitest";
import { safeRedirectPath } from "./safe-redirect";

it("keeps paths on this site", () => {
  expect(safeRedirectPath("/bookings?status=PENDING")).toBe("/bookings?status=PENDING");
});

it.each([null, undefined, "", "//evil.test", "/\\evil.test", "https://evil.test", "javascript:alert(1)"])(
  "refuses %s",
  (from) => expect(safeRedirectPath(from)).toBeNull()
);
