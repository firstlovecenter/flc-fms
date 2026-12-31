import { describe, expect, it } from "vitest";
import { cn } from "@/lib/utils";

describe("cn", () => {
  it("keeps the app's text sizes next to a text colour", () => {
    expect(cn("text-body text-red-700")).toBe("text-body text-red-700");
    expect(cn("text-caption", "text-muted-foreground")).toBe("text-caption text-muted-foreground");
  });

  it("lets a later size or padding win", () => {
    expect(cn("text-body", "text-sm")).toBe("text-sm");
    expect(cn("py-6", "p-0")).toBe("p-0");
  });
});
